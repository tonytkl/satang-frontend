import type {
  MutationResultDTO,
  RemoteChangeDTO,
  SyncOperationDTO,
  SyncRecordDTO,
  SyncRequestDTO,
  SyncResponseDTO,
} from "@/features/sync/dto";
import type { EntityType } from "@/features/sync/types";

export const MAX_SYNC_RECORD_BYTES = 16 * 1024;
const SYNC_REQUEST_TIMEOUT_MS = 30_000;

const recordFields: Record<EntityType, string[]> = {
  wallet: [
    "id",
    "name",
    "currency",
    "type",
    "isActive",
    "createdAt",
  ],
  category: ["id", "name", "type", "isActive", "createdAt"],
  transaction: [
    "id",
    "walletId",
    "walletName",
    "type",
    "amount",
    "currency",
    "categoryId",
    "categoryName",
    "description",
    "date",
    "imageUrl",
    "createdAt",
  ],
};
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type FetchRequest = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

export class SyncApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "SyncApiError";
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUtcTimestamp(value: unknown): value is string {
  return (
    typeof value === "string" &&
    Number.isFinite(Date.parse(value)) &&
    /(?:Z|\+00:00)$/.test(value)
  );
}

function isTransactionDate(value: string): boolean {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsedDate = new Date(`${value}T00:00:00.000Z`);
    return (
      Number.isFinite(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === value
    );
  }
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  ) {
    return false;
  }
  const localDateTime = new Date(`${value.slice(0, 19)}Z`);
  return (
    Number.isFinite(Date.parse(value)) &&
    Number.isFinite(localDateTime.getTime()) &&
    localDateTime.toISOString().slice(0, 19) === value.slice(0, 19)
  );
}

function isEntityRecord(
  value: unknown,
  entityType: EntityType,
  id: string,
): value is SyncRecordDTO {
  if (!isObject(value) || value.id !== id || !uuidPattern.test(id)) {
    return false;
  }
  const allowedFields = new Set(recordFields[entityType]);
  if (Object.keys(value).some((field) => !allowedFields.has(field))) {
    return false;
  }
  if (typeof value.createdAt !== "string" || !isUtcTimestamp(value.createdAt)) {
    return false;
  }

  if (entityType === "wallet") {
    return (
      typeof value.name === "string" &&
      value.name.trim().length > 0 &&
      value.name.length <= 256 &&
      typeof value.currency === "string" &&
      value.currency.trim().length > 0 &&
      value.currency.length <= 16 &&
      (value.type === "DEBIT" ||
        value.type === "CREDIT" ||
        value.type === "INVESTMENT") &&
      typeof value.isActive === "boolean"
    );
  }
  if (entityType === "category") {
    return (
      typeof value.name === "string" &&
      value.name.trim().length > 0 &&
      value.name.length <= 256 &&
      (value.type === "INCOME" ||
        value.type === "EXPENSE" ||
        value.type === "TRANSFER") &&
      typeof value.isActive === "boolean"
    );
  }
  return (
    typeof value.walletId === "string" &&
    uuidPattern.test(value.walletId) &&
    typeof value.walletName === "string" &&
    value.walletName.length <= 256 &&
    (value.type === "INCOME" ||
      value.type === "EXPENSE" ||
      value.type === "TRANSFER") &&
    typeof value.amount === "number" &&
    Number.isFinite(value.amount) &&
    value.amount !== 0 &&
    typeof value.currency === "string" &&
    value.currency.trim().length > 0 &&
    value.currency.length <= 16 &&
    typeof value.categoryId === "string" &&
    uuidPattern.test(value.categoryId) &&
    typeof value.categoryName === "string" &&
    value.categoryName.length <= 256 &&
    typeof value.date === "string" &&
    isTransactionDate(value.date) &&
    (value.description === undefined ||
      typeof value.description === "string") &&
    (value.imageUrl === undefined || typeof value.imageUrl === "string")
  );
}

function utf8ByteLength(value: string): number {
  let length = 0;
  for (const character of value) {
    const codePoint = character.codePointAt(0) ?? 0;
    length +=
      codePoint <= 0x7f
        ? 1
        : codePoint <= 0x7ff
          ? 2
          : codePoint <= 0xffff
            ? 3
            : 4;
  }
  return length;
}

export function isSyncRecordWithinSizeLimit(record: SyncRecordDTO): boolean {
  return utf8ByteLength(JSON.stringify(record)) <= MAX_SYNC_RECORD_BYTES;
}

export function assertValidSyncOperation(operation: SyncOperationDTO): void {
  if (
    !uuidPattern.test(operation.operationId) ||
    !uuidPattern.test(operation.id) ||
    (operation.entityType !== "wallet" &&
      operation.entityType !== "category" &&
      operation.entityType !== "transaction") ||
    !isUtcTimestamp(operation.updatedAt)
  ) {
    throw new SyncApiError("The sync request contains an invalid operation.");
  }

  if (operation.action === "upsert") {
    if (
      !isEntityRecord(operation.record, operation.entityType, operation.id) ||
      !isSyncRecordWithinSizeLimit(operation.record)
    ) {
      throw new SyncApiError("The sync request contains an invalid record.");
    }
  } else if (operation.action !== "delete" || operation.record !== undefined) {
    throw new SyncApiError("The sync request contains an invalid operation.");
  }
}

function assertValidRequest(request: SyncRequestDTO): void {
  if (
    request.version !== 1 ||
    !Array.isArray(request.operations) ||
    request.operations.length > 10 ||
    (request.cursor !== undefined && typeof request.cursor !== "string") ||
    (request.continuation !== undefined &&
      typeof request.continuation !== "string")
  ) {
    throw new SyncApiError("The sync request has an unsupported version or size.");
  }
  const operationIds = new Set<string>();
  for (const operation of request.operations) {
    if (operationIds.has(operation.operationId)) {
      throw new SyncApiError("The sync request contains an invalid operation.");
    }
    operationIds.add(operation.operationId);
    assertValidSyncOperation(operation);
  }

  if (utf8ByteLength(JSON.stringify(request)) > 512 * 1024) {
    throw new SyncApiError("The sync request exceeds the 512 KiB limit.");
  }
}

function isMutationResult(value: unknown): value is MutationResultDTO {
  if (
    !isObject(value) ||
    typeof value.operationId !== "string" ||
    !uuidPattern.test(value.operationId) ||
    (value.entityType !== "wallet" &&
      value.entityType !== "category" &&
      value.entityType !== "transaction") ||
    typeof value.id !== "string" ||
    !uuidPattern.test(value.id) ||
    (value.status !== "accepted" &&
      value.status !== "conflict" &&
      value.status !== "rejected")
  ) {
    return false;
  }
  if (value.status === "rejected") {
    return (
      typeof value.code === "string" &&
      value.code.length > 0 &&
      typeof value.message === "string" &&
      value.message.length > 0
    );
  }
  return (
    typeof value.revision === "number" &&
    Number.isInteger(value.revision) &&
    value.revision > 0 &&
    isUtcTimestamp(value.updatedAt) &&
    typeof value.deleted === "boolean" &&
    (value.deleted ||
      isEntityRecord(value.record, value.entityType, value.id))
  );
}

function isRemoteChange(value: unknown): value is RemoteChangeDTO {
  return (
    isObject(value) &&
    typeof value.revision === "number" &&
    Number.isInteger(value.revision) &&
    value.revision > 0 &&
    (value.entityType === "wallet" ||
      value.entityType === "category" ||
      value.entityType === "transaction") &&
    typeof value.id === "string" &&
    uuidPattern.test(value.id) &&
    isUtcTimestamp(value.updatedAt) &&
    typeof value.deleted === "boolean" &&
    (value.deleted ||
      isEntityRecord(value.record, value.entityType, value.id))
  );
}

function parseResponse(value: unknown): SyncResponseDTO {
  if (isObject(value) && Array.isArray(value.results)) {
    value.results = value.results.map((result) => {
      if (
        isObject(result) &&
        (result.status === "accepted" || result.status === "conflict") &&
        result.deleted === undefined
      ) {
        return { ...result, deleted: false };
      }
      return result;
    });
  }

  if (
    !isObject(value) ||
    value.version !== 1 ||
    typeof value.cursor !== "string" ||
    (value.continuation !== undefined &&
      typeof value.continuation !== "string") ||
    !Array.isArray(value.results) ||
    value.results.length > 10 ||
    !Array.isArray(value.changes) ||
    value.changes.length > 10 ||
    !value.results.every(isMutationResult) ||
    !value.changes.every(isRemoteChange)
  ) {
    throw new SyncApiError("The sync server returned an invalid response.");
  }

  return {
    version: 1,
    cursor: value.cursor,
    ...(typeof value.continuation === "string"
      ? { continuation: value.continuation }
      : {}),
    results: value.results,
    changes: value.changes,
  };
}

export async function postSync(
  baseUrl: string,
  token: string,
  request: SyncRequestDTO,
  fetchRequest: FetchRequest = fetch,
): Promise<SyncResponseDTO> {
  assertValidRequest(request);
  const normalizedBaseUrl = baseUrl.trim().replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(`${normalizedBaseUrl}/api/v1.0/sync`);
  } catch {
    throw new SyncApiError("Enter a valid API base URL.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new SyncApiError("The API base URL must use HTTP or HTTPS.");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new SyncApiError(
      "The API base URL cannot contain credentials, query, or fragment.",
    );
  }

  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let timedOut = false;
  let response: Response;
  let responseText: string;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new SyncApiError("The sync request timed out."));
      }, SYNC_REQUEST_TIMEOUT_MS);
    });
    const fetchResponse = async () => {
      const result = await fetchRequest(url.toString(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {}),
        },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      return { response: result, responseText: await result.text() };
    };
    ({ response, responseText } = await Promise.race([fetchResponse(), deadline]));
  } catch (error) {
    throw new SyncApiError(
      timedOut
        ? "The sync request timed out."
        : error instanceof Error ? error.message : "The sync request failed.",
    );
  } finally {
    if (timeout !== undefined) {
      clearTimeout(timeout);
    }
  }

  let payload: unknown;
  try {
    payload = JSON.parse(responseText);
  } catch {
    throw new SyncApiError(
      response.ok
        ? "The sync server returned invalid JSON."
        : `The sync request failed with HTTP ${response.status}.`,
      response.status,
    );
  }

  if (!response.ok) {
    const message =
      isObject(payload) && typeof payload.message === "string"
        ? payload.message
        : `The sync request failed with HTTP ${response.status}.`;
    throw new SyncApiError(message, response.status);
  }

  return parseResponse(payload);
}

export function assertResponseMatchesRequest(
  response: SyncResponseDTO,
  request: SyncRequestDTO,
): void {
  if (response.results.length !== request.operations.length) {
    throw new SyncApiError("The sync response omitted operation results.");
  }
  const expected = new Map(
    request.operations.map((operation) => [
      operation.operationId,
      operation,
    ]),
  );
  const seen = new Set<string>();

  for (const result of response.results) {
    const operation = expected.get(result.operationId);
    if (
      !operation ||
      seen.has(result.operationId) ||
      operation.entityType !== result.entityType ||
      operation.id !== result.id
    ) {
      throw new SyncApiError("The sync response did not match the request.");
    }
    if (
      result.status === "accepted" &&
      ((operation.action === "delete") !== result.deleted)
    ) {
      throw new SyncApiError("The sync response contained an invalid outcome.");
    }
    seen.add(result.operationId);
  }

  for (let index = 1; index < response.changes.length; index += 1) {
    if (response.changes[index].revision <= response.changes[index - 1].revision) {
      throw new SyncApiError("The sync response changes are not ordered.");
    }
  }
}
