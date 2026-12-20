import { randomUUID } from "expo-crypto";
import {
  isSyncRecordWithinSizeLimit,
  MAX_SYNC_RECORD_BYTES,
} from "@/features/sync/api";
import { toSyncRecordDTO } from "@/features/sync/mappers";
import type { SyncRepositoryPort } from "@/features/sync/repository";
import type {
  CategoryRecord,
  EntityRecord,
  EntityType,
  SyncScope,
  TransactionRecord,
  WalletRecord,
} from "@/features/sync/types";

// TODO: Remove or reuse this validation when replacing the prototype service functions.
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUtcTimestamp(value: string): boolean {
  return (
    Number.isFinite(Date.parse(value)) &&
    /(?:Z|\+00:00)$/.test(value)
  );
}

function validateRecord(entityType: EntityType, record: EntityRecord): void {
  if (!uuidPattern.test(record.id) || !isUtcTimestamp(record.createdAt)) {
    throw new Error("Record id and createdAt must be valid UUID and UTC values.");
  }

  if (entityType === "wallet") {
    if (!("name" in record) || !("currency" in record)) {
      throw new Error("Wallet details are invalid.");
    }
    const wallet = record;
    if (
      !wallet.name.trim() ||
      wallet.name.length > 256 ||
      !wallet.currency.trim() ||
      wallet.currency.length > 16 ||
      !["DEBIT", "CREDIT", "INVESTMENT"].includes(wallet.type)
    ) {
      throw new Error("Wallet details are invalid.");
    }
    return;
  }
  if (entityType === "category") {
    if (!("name" in record) || "currency" in record) {
      throw new Error("Category details are invalid.");
    }
    const category = record;
    if (
      !category.name.trim() ||
      category.name.length > 256 ||
      !["INCOME", "EXPENSE", "TRANSFER"].includes(category.type)
    ) {
      throw new Error("Category details are invalid.");
    }
    return;
  }

  if (!("walletId" in record)) {
    throw new Error("Transaction details are invalid.");
  }
  const transaction = record;
  if (
    !uuidPattern.test(transaction.walletId) ||
    !uuidPattern.test(transaction.categoryId) ||
    !Number.isFinite(transaction.amount) ||
    transaction.amount === 0 ||
    transaction.walletName.length > 256 ||
    transaction.categoryName.length > 256 ||
    !transaction.currency.trim() ||
    transaction.currency.length > 16 ||
    !["INCOME", "EXPENSE", "TRANSFER"].includes(transaction.type) ||
    !Number.isFinite(Date.parse(transaction.date))
  ) {
    throw new Error("Transaction details are invalid.");
  }
}

// TODO: Remove this sample data generator when the sync prototype is retired.
export async function createSampleData(
  repository: SyncRepositoryPort,
  scope: SyncScope,
  createId: () => string = randomUUID,
  now: () => string = () => new Date().toISOString(),
): Promise<void> {
  const createdAt = now();
  const wallet: WalletRecord = {
    id: createId(),
    name: "Sample wallet",
    currency: "THB",
    type: "DEBIT",
    isActive: true,
    createdAt,
  };
  const category: CategoryRecord = {
    id: createId(),
    name: "Sample expense",
    type: "EXPENSE",
    isActive: true,
    createdAt,
  };
  const transaction: TransactionRecord = {
    id: createId(),
    walletId: wallet.id,
    walletName: wallet.name,
    type: "EXPENSE",
    amount: 42,
    currency: wallet.currency,
    categoryId: category.id,
    categoryName: category.name,
    description: "Sample transaction",
    date: createdAt,
    createdAt,
  };

  validateRecord("wallet", wallet);
  validateRecord("category", category);
  validateRecord("transaction", transaction);
  await repository.saveRecord(scope, "wallet", wallet, createdAt);
  await repository.saveRecord(scope, "category", category, createdAt);
  await repository.saveRecord(scope, "transaction", transaction, createdAt);
}

// TODO: Replace this prototype edit action with real editing workflows.
export async function editLocalRecord(
  repository: SyncRepositoryPort,
  scope: SyncScope,
  entityType: EntityType,
  id: string,
  now: () => string = () => new Date().toISOString(),
): Promise<void> {
  const localRecord = await repository.getRecord(scope, entityType, id);
  if (!localRecord || localRecord.deleted) {
    throw new Error("The local record is no longer available.");
  }

  let edited: EntityRecord;
  if (
    entityType === "wallet" &&
    "name" in localRecord.record &&
    "currency" in localRecord.record
  ) {
    const record = localRecord.record;
    edited = {
      ...record,
      name: record.name.endsWith(" (edited)")
        ? record.name.slice(0, -" (edited)".length)
        : `${record.name} (edited)`,
    };
  } else if (entityType === "category" && "name" in localRecord.record) {
    const record = localRecord.record;
    edited = {
      ...record,
      name: record.name.endsWith(" (edited)")
        ? record.name.slice(0, -" (edited)".length)
        : `${record.name} (edited)`,
    };
  } else if (
    entityType === "transaction" &&
    "walletId" in localRecord.record
  ) {
    const record = localRecord.record;
    edited = {
      ...record,
      description: record.description?.startsWith("Edited: ")
        ? record.description.slice("Edited: ".length)
        : `Edited: ${record.description ?? ""}`.trim(),
    };
  } else {
    throw new Error("The local record does not match its entity type.");
  }

  validateRecord(entityType, edited);
  if (!isSyncRecordWithinSizeLimit(toSyncRecordDTO(entityType, edited))) {
    throw new Error(
      `The edited record exceeds the ${MAX_SYNC_RECORD_BYTES / 1024} KiB sync limit.`,
    );
  }
  await repository.saveRecord(scope, entityType, edited, now());
}

// TODO: Remove this prototype delete action when replacing the sync test screen.
export async function deleteLocalRecord(
  repository: SyncRepositoryPort,
  scope: SyncScope,
  entityType: EntityType,
  id: string,
): Promise<void> {
  await repository.deleteRecord(scope, entityType, id);
}
