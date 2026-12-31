import { randomUUID } from "expo-crypto";
import type { SQLiteBindValue } from "expo-sqlite";
import { getSyncDatabase, type SyncDatabase } from "@/db/database";
import { assertValidSyncOperation } from "@/features/sync/api";
import {
  notifyRecordChanged,
  notifySyncCommitted,
} from "@/features/sync/events";
import type {
  RemoteChangeDTO,
  SyncRecordDTO,
  SyncRequestDTO,
  SyncResponseDTO,
} from "@/features/sync/dto";
import { fromSyncRecordDTO } from "@/features/sync/mappers";
import type {
  CategoryRecord,
  EntityAction,
  EntityRecord,
  EntityType,
  LocalRecord,
  RejectedOperation,
  SyncOperation,
  SyncScope,
  SyncState,
  TransactionRecord,
  WalletRecord,
} from "@/features/sync/types";

type RecordMetadata = {
  id: string;
  created_at: string | null;
  updated_at: string;
  deleted: number;
  error_message: string | null;
};

type RecordRow = RecordMetadata & (
  | {
      entity_type: "wallet";
      name: string | null;
      currency: string | null;
      type: WalletRecord["type"] | null;
      is_active: number | null;
    }
  | {
      entity_type: "category";
      name: string | null;
      type: CategoryRecord["type"] | null;
      is_active: number | null;
    }
  | {
      entity_type: "transaction";
      wallet_id: string | null;
      wallet_name: string | null;
      type: TransactionRecord["type"] | null;
      amount: number | null;
      currency: string | null;
      category_id: string | null;
      category_name: string | null;
      description: string | null;
      date: string | null;
      image_url: string | null;
    }
);

const tables: Record<EntityType, string> = {
  wallet: "local_wallets",
  category: "local_categories",
  transaction: "local_transactions",
};

const recordColumns: Record<EntityType, readonly string[]> = {
  wallet: ["name", "currency", "type", "is_active", "created_at"],
  category: ["name", "type", "is_active", "created_at"],
  transaction: [
    "wallet_id",
    "wallet_name",
    "type",
    "amount",
    "currency",
    "category_id",
    "category_name",
    "description",
    "date",
    "image_url",
    "created_at",
  ],
};

type OutboxRow = {
  operation_id: string;
  entity_type: EntityType;
  action: EntityAction;
  id: string;
  record_json: string | null;
  updated_at: string;
  error_code: string | null;
  error_message: string | null;
};

const entityOrder = `
  CASE entity_type
    WHEN 'wallet' THEN 0
    WHEN 'category' THEN 1
    ELSE 2
  END
`;

function normalizeRecord(
  entityType: EntityType,
  record: EntityRecord,
): EntityRecord {
  if (entityType !== "transaction" || !("walletId" in record)) {
    return record;
  }

  const amount =
    record.type === "EXPENSE"
      ? -Math.abs(record.amount)
      : record.type === "INCOME"
        ? Math.abs(record.amount)
        : record.amount;
  return amount === record.amount ? record : { ...record, amount };
}

export interface SyncRepositoryPort {
  listRecords(
    scope: SyncScope,
    entityType?: EntityType,
  ): Promise<LocalRecord[]>;
  getRecord(
    scope: SyncScope,
    entityType: EntityType,
    id: string,
  ): Promise<LocalRecord | null>;
  saveRecord(
    scope: SyncScope,
    entityType: EntityType,
    record: EntityRecord,
    updatedAt?: string,
  ): Promise<void>;
  deleteRecord(
    scope: SyncScope,
    entityType: EntityType,
    id: string,
    updatedAt?: string,
  ): Promise<void>;
  getOutboxBatch(scope: SyncScope, limit?: number): Promise<SyncOperation[]>;
  getOutboxCount(scope: SyncScope): Promise<number>;
  getSyncState(scope: SyncScope): Promise<SyncState>;
  getRejectedOperations(scope: SyncScope): Promise<RejectedOperation[]>;
  applySyncPage(
    scope: SyncScope,
    request: SyncRequestDTO,
    response: SyncResponseDTO,
  ): Promise<void>;
}

function scopeParams(scope: SyncScope): string[] {
  return [scope.environment, scope.accountId];
}

function parseLocalRecord(row: RecordRow): LocalRecord | null {
  if (!row.created_at && row.deleted === 1) {
    return null;
  }

  let record: EntityRecord;
  if (row.entity_type === "wallet") {
    if (
      row.name === null || row.currency === null || row.type === null ||
      row.is_active === null || row.created_at === null
    ) {
      throw new Error("Stored wallet is incomplete.");
    }
    record = {
      id: row.id,
      name: row.name,
      currency: row.currency,
      type: row.type,
      isActive: row.is_active === 1,
      createdAt: row.created_at,
    };
  } else if (row.entity_type === "category") {
    if (
      row.name === null || row.type === null ||
      row.is_active === null || row.created_at === null
    ) {
      throw new Error("Stored category is incomplete.");
    }
    record = {
      id: row.id,
      name: row.name,
      type: row.type,
      isActive: row.is_active === 1,
      createdAt: row.created_at,
    };
  } else {
    if (
      row.wallet_id === null || row.wallet_name === null || row.type === null ||
      row.amount === null || row.currency === null || row.category_id === null ||
      row.category_name === null || row.date === null || row.created_at === null
    ) {
      throw new Error("Stored transaction is incomplete.");
    }
    record = {
      id: row.id,
      walletId: row.wallet_id,
      walletName: row.wallet_name,
      type: row.type,
      amount: row.amount,
      currency: row.currency,
      categoryId: row.category_id,
      categoryName: row.category_name,
      ...(row.description !== null ? { description: row.description } : {}),
      date: row.date,
      ...(row.image_url !== null ? { imageUrl: row.image_url } : {}),
      createdAt: row.created_at,
    };
  }

  return {
    entityType: row.entity_type,
    record,
    updatedAt: row.updated_at,
    deleted: row.deleted === 1,
    ...(row.error_message ? { error: row.error_message } : {}),
  };
}

function getRecordValues(
  entityType: EntityType,
  record: EntityRecord,
): SQLiteBindValue[] {
  if (entityType === "wallet" && "name" in record && "currency" in record) {
    return [
      record.name, record.currency, record.type,
      record.isActive ? 1 : 0, record.createdAt,
    ];
  }
  if (entityType === "category" && "name" in record && !("currency" in record)) {
    return [record.name, record.type, record.isActive ? 1 : 0, record.createdAt];
  }
  if (entityType === "transaction" && "walletId" in record) {
    return [
      record.walletId, record.walletName, record.type, record.amount, record.currency,
      record.categoryId, record.categoryName, record.description ?? null, record.date,
      record.imageUrl ?? null, record.createdAt,
    ];
  }
  throw new Error(`Record does not match entity type ${entityType}.`);
}

async function upsertLocalRecord(
  transaction: SyncDatabase,
  scope: SyncScope,
  entityType: EntityType,
  id: string,
  record: EntityRecord | undefined,
  updatedAt: string,
  deleted: boolean,
): Promise<void> {
  if ((!record && !deleted) || (record && record.id !== id)) {
    throw new Error("Local record does not match its sync version.");
  }
  const columns = recordColumns[entityType];
  const values = record
    ? getRecordValues(entityType, record)
    : columns.map(() => null);
  await transaction.runAsync(
    `INSERT INTO ${tables[entityType]}
      (environment, account_id, id, ${columns.join(", ")}, updated_at, deleted, error_code, error_message)
     VALUES (?, ?, ?, ${columns.map(() => "?").join(", ")}, ?, ?, NULL, NULL)
     ON CONFLICT(environment, account_id, id) DO UPDATE SET
       ${columns.map((column) => `${column} = excluded.${column}`).join(", ")},
       updated_at = excluded.updated_at,
       deleted = excluded.deleted,
       error_code = NULL,
       error_message = NULL`,
    ...scopeParams(scope),
    id,
    ...values,
    updatedAt,
    deleted ? 1 : 0,
  );
}

function parseOperation(row: OutboxRow): SyncOperation {
  return {
    operationId: row.operation_id,
    entityType: row.entity_type,
    action: row.action,
    id: row.id,
    updatedAt: row.updated_at,
    ...(row.record_json
      ? { record: JSON.parse(row.record_json) as EntityRecord }
      : {}),
  };
}

export class SyncRepository implements SyncRepositoryPort {
  constructor(
    private readonly openDatabase: () => Promise<SyncDatabase> = getSyncDatabase,
    private readonly createId: () => string = randomUUID,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async listRecords(
    scope: SyncScope,
    entityType?: EntityType,
  ): Promise<LocalRecord[]> {
    const database = await this.openDatabase();
    const entityTypes: EntityType[] = entityType
      ? [entityType]
      : ["wallet", "category", "transaction"];
    const rows = (await Promise.all(entityTypes.map((type) =>
      database.getAllAsync<RecordRow>(
        `SELECT *, '${type}' AS entity_type FROM ${tables[type]}
          WHERE environment = ? AND account_id = ?
            AND (deleted = 0 OR error_message IS NOT NULL)
          ORDER BY updated_at DESC`,
        ...scopeParams(scope),
      ),
    ))).flat();
    if (!entityType) {
      rows.sort((a, b) =>
        a.updated_at === b.updated_at ? 0 : a.updated_at < b.updated_at ? 1 : -1,
      );
    }

    return rows.flatMap((row) => {
      const record = parseLocalRecord(row);
      return record ? [record] : [];
    });
  }

  async getRecord(
    scope: SyncScope,
    entityType: EntityType,
    id: string,
  ): Promise<LocalRecord | null> {
    const database = await this.openDatabase();
    const row = await database.getFirstAsync<RecordRow>(
      `SELECT *, '${entityType}' AS entity_type FROM ${tables[entityType]}
        WHERE environment = ? AND account_id = ? AND id = ?`,
      ...scopeParams(scope),
      id,
    );

    return row ? parseLocalRecord(row) : null;
  }

  async saveRecord(
    scope: SyncScope,
    entityType: EntityType,
    record: EntityRecord,
    updatedAt = this.now(),
  ): Promise<void> {
    const operationId = this.createId();
    const normalizedRecord = normalizeRecord(entityType, record);
    const recordJson = JSON.stringify(normalizedRecord);
    assertValidSyncOperation({
      operationId,
      entityType,
      action: "upsert",
      id: record.id,
      updatedAt,
      record: normalizedRecord,
    });
    const database = await this.openDatabase();
    const scopeValues = scopeParams(scope);

    await database.withTransaction(async (transaction) => {
      await upsertLocalRecord(
        transaction, scope, entityType, normalizedRecord.id, normalizedRecord,
        updatedAt, false,
      );
      await transaction.runAsync(
        `DELETE FROM sync_outbox
          WHERE environment = ? AND account_id = ? AND entity_type = ? AND id = ?`,
        ...scopeValues,
        entityType,
        normalizedRecord.id,
      );
      await transaction.runAsync(
        `INSERT INTO sync_outbox
          (operation_id, environment, account_id, entity_type, action, id, record_json, updated_at, error_code, error_message)
         VALUES (?, ?, ?, ?, 'upsert', ?, ?, ?, NULL, NULL)`,
        operationId,
        ...scopeValues,
        entityType,
        normalizedRecord.id,
        recordJson,
        updatedAt,
      );
    });
    notifyRecordChanged({ scope, entityType, id: normalizedRecord.id });
  }

  async deleteRecord(
    scope: SyncScope,
    entityType: EntityType,
    id: string,
    updatedAt = this.now(),
  ): Promise<void> {
    const operationId = this.createId();
    assertValidSyncOperation({
      operationId,
      entityType,
      action: "delete",
      id,
      updatedAt,
    });
    const database = await this.openDatabase();
    const scopeValues = scopeParams(scope);

    await database.withTransaction(async (transaction) => {
      const existing = await transaction.getFirstAsync<{ id: string; deleted: number }>(
        `SELECT id, deleted FROM ${tables[entityType]}
          WHERE environment = ? AND account_id = ? AND id = ?`,
        ...scopeValues,
        id,
      );
      const failedDelete = existing?.deleted === 1
        ? await transaction.getFirstAsync<{ operation_id: string }>(
            `SELECT operation_id FROM sync_outbox
              WHERE environment = ? AND account_id = ? AND entity_type = ? AND id = ?
                AND action = 'delete' AND error_code IS NOT NULL`,
            ...scopeValues,
            entityType,
            id,
          )
        : null;
      if (!existing || (existing.deleted === 1 && !failedDelete)) {
        throw new Error("Cannot delete a record that is not active locally");
      }

      await transaction.runAsync(
        `UPDATE ${tables[entityType]}
            SET updated_at = ?, deleted = 1, error_code = NULL, error_message = NULL
          WHERE environment = ? AND account_id = ? AND id = ?`,
        updatedAt,
        ...scopeValues,
        id,
      );
      await transaction.runAsync(
        `DELETE FROM sync_outbox
          WHERE environment = ? AND account_id = ? AND entity_type = ? AND id = ?`,
        ...scopeValues,
        entityType,
        id,
      );
      await transaction.runAsync(
        `INSERT INTO sync_outbox
          (operation_id, environment, account_id, entity_type, action, id, record_json, updated_at, error_code, error_message)
         VALUES (?, ?, ?, ?, 'delete', ?, NULL, ?, NULL, NULL)`,
        operationId,
        ...scopeValues,
        entityType,
        id,
        updatedAt,
      );
    });
    notifyRecordChanged({ scope, entityType, id });
  }

  async getOutboxBatch(
    scope: SyncScope,
    limit = 10,
  ): Promise<SyncOperation[]> {
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<OutboxRow>(
      `SELECT operation_id, entity_type, action, id, record_json, updated_at, error_code, error_message
         FROM sync_outbox
        WHERE environment = ? AND account_id = ? AND error_code IS NULL
        ORDER BY ${entityOrder}, rowid
        LIMIT ?`,
      ...scopeParams(scope),
      limit,
    );

    return rows.map(parseOperation);
  }

  async getOutboxCount(scope: SyncScope): Promise<number> {
    const database = await this.openDatabase();
    const row = await database.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM sync_outbox
        WHERE environment = ? AND account_id = ? AND error_code IS NULL`,
      ...scopeParams(scope),
    );
    return row?.count ?? 0;
  }

  async getSyncState(scope: SyncScope): Promise<SyncState> {
    const database = await this.openDatabase();
    const row = await database.getFirstAsync<{
      cursor: string | null;
      continuation: string | null;
    }>(
      `SELECT cursor, continuation FROM sync_state
        WHERE environment = ? AND account_id = ?`,
      ...scopeParams(scope),
    );
    return {
      ...(row?.cursor ? { cursor: row.cursor } : {}),
      ...(row?.continuation ? { continuation: row.continuation } : {}),
    };
  }

  async getRejectedOperations(scope: SyncScope): Promise<RejectedOperation[]> {
    const database = await this.openDatabase();
    const rows = await database.getAllAsync<OutboxRow>(
      `SELECT operation_id, entity_type, action, id, record_json, updated_at, error_code, error_message
         FROM sync_outbox
        WHERE environment = ? AND account_id = ? AND error_code IS NOT NULL
        ORDER BY rowid`,
      ...scopeParams(scope),
    );
    return rows.map((row) => ({
      operationId: row.operation_id,
      entityType: row.entity_type,
      id: row.id,
      message: row.error_message ?? "The server rejected this change.",
    }));
  }

  async applySyncPage(
    scope: SyncScope,
    request: SyncRequestDTO,
    response: SyncResponseDTO,
  ): Promise<void> {
    const database = await this.openDatabase();
    const uploaded = new Map(
      request.operations.map((operation) => [operation.operationId, operation]),
    );

    await database.withTransaction(async (transaction) => {
      for (const result of response.results) {
        const operation = uploaded.get(result.operationId);
        if (!operation) {
          throw new Error(`Unexpected sync result ${result.operationId}`);
        }
        const storedOperation = await transaction.getFirstAsync<OutboxRow>(
          `SELECT operation_id, entity_type, action, id, record_json, updated_at, error_code, error_message
             FROM sync_outbox
            WHERE operation_id = ? AND environment = ? AND account_id = ?`,
          result.operationId,
          ...scopeParams(scope),
        );

        if (!storedOperation) {
          continue;
        }

        if (result.status === "rejected") {
          await transaction.runAsync(
            `UPDATE sync_outbox SET error_code = ?, error_message = ?
              WHERE operation_id = ? AND environment = ? AND account_id = ?`,
            result.code ?? "rejected",
            result.message ?? "The server rejected this change.",
            result.operationId,
            ...scopeParams(scope),
          );
          await transaction.runAsync(
            `UPDATE ${tables[operation.entityType]} SET error_code = ?, error_message = ?
              WHERE environment = ? AND account_id = ? AND id = ? AND updated_at = ?`,
            result.code ?? "rejected",
            result.message ?? "The server rejected this change.",
            ...scopeParams(scope),
            operation.id,
            operation.updatedAt,
          );
          continue;
        }

        await transaction.runAsync(
          `DELETE FROM sync_outbox
            WHERE operation_id = ? AND environment = ? AND account_id = ?`,
          result.operationId,
          ...scopeParams(scope),
        );
        if (result.updatedAt && result.revision) {
          await storeAuthoritativeVersion(transaction, scope, {
            entityType: result.entityType,
            id: result.id,
            updatedAt: result.updatedAt,
            revision: result.revision,
            deleted: result.deleted ?? false,
            ...(result.record ? { record: result.record } : {}),
          });
        }
      }

      for (const change of response.changes) {
        await storeAuthoritativeVersion(transaction, scope, change);
      }

      await transaction.runAsync(
        `INSERT INTO sync_state (environment, account_id, cursor, continuation)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(environment, account_id) DO UPDATE SET
           cursor = excluded.cursor,
           continuation = excluded.continuation`,
        ...scopeParams(scope),
        response.cursor,
        response.continuation ?? null,
      );
    });
    notifySyncCommitted({ scope });
  }
}

async function storeAuthoritativeVersion(
  transaction: SyncDatabase,
  scope: SyncScope,
  version: Pick<
    RemoteChangeDTO,
    "entityType" | "id" | "updatedAt" | "revision" | "deleted"
  > & { record?: SyncRecordDTO },
): Promise<void> {
  if ((!version.record && !version.deleted) ||
      (version.record && version.record.id !== version.id)) {
    throw new Error("Sync version does not contain a matching record.");
  }
  const scopeValues = scopeParams(scope);
  const current = await transaction.getFirstAsync<{
    record_json: string | null;
    updated_at: string;
    revision: number;
    deleted: number;
  }>(
    `SELECT record_json, updated_at, revision, deleted FROM server_shadow
      WHERE environment = ? AND account_id = ? AND entity_type = ? AND id = ?`,
    ...scopeValues,
    version.entityType,
    version.id,
  );
  let record: EntityRecord | undefined;
  let updatedAt = version.updatedAt;
  let deleted = version.deleted;
  if (current && current.revision > version.revision) {
    record = current.record_json
      ? JSON.parse(current.record_json) as EntityRecord
      : undefined;
    updatedAt = current.updated_at;
    deleted = current.deleted === 1;
  } else {
    record = version.record
      ? normalizeRecord(
          version.entityType,
          fromSyncRecordDTO(version.entityType, version.record),
        )
      : undefined;
    await transaction.runAsync(
      `INSERT INTO server_shadow
        (environment, account_id, entity_type, id, record_json, updated_at, revision, deleted)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(environment, account_id, entity_type, id) DO UPDATE SET
         record_json = excluded.record_json,
         updated_at = excluded.updated_at,
         revision = excluded.revision,
         deleted = excluded.deleted`,
      ...scopeValues,
      version.entityType,
      version.id,
      record ? JSON.stringify(record) : null,
      version.updatedAt,
      version.revision,
      version.deleted ? 1 : 0,
    );
  }

  const pending = await transaction.getFirstAsync<{ operation_id: string }>(
    `SELECT operation_id FROM sync_outbox
      WHERE environment = ? AND account_id = ? AND entity_type = ? AND id = ?
      LIMIT 1`,
    ...scopeValues,
    version.entityType,
    version.id,
  );
  if (pending) {
    return;
  }

  await upsertLocalRecord(
    transaction, scope, version.entityType, version.id, record,
    updatedAt, deleted,
  );
}

export const syncRepository = new SyncRepository();
