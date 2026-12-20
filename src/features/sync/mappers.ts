import type {
  CategoryDTO,
  SyncOperationDTO,
  SyncRecordDTO,
  TransactionDTO,
  WalletDTO,
} from "@/features/sync/dto";
import type {
  EntityRecord,
  EntityType,
  SyncOperation,
} from "@/features/sync/types";

export function toSyncRecordDTO(
  entityType: EntityType,
  record: EntityRecord,
): SyncRecordDTO {
  if (entityType === "wallet" && "name" in record && "currency" in record) {
    const wallet: WalletDTO = {
      id: record.id,
      name: record.name,
      currency: record.currency,
      type: record.type,
      isActive: record.isActive,
      createdAt: record.createdAt,
    };
    return wallet;
  }
  if (entityType === "category" && "name" in record && !("currency" in record)) {
    const category: CategoryDTO = {
      id: record.id,
      name: record.name,
      type: record.type,
      isActive: record.isActive,
      createdAt: record.createdAt,
    };
    return category;
  }
  if (entityType === "transaction" && "walletId" in record) {
    const transaction: TransactionDTO = {
      id: record.id,
      walletId: record.walletId,
      walletName: record.walletName,
      type: record.type,
      amount: record.amount,
      currency: record.currency,
      categoryId: record.categoryId,
      categoryName: record.categoryName,
      ...(record.description !== undefined
        ? { description: record.description }
        : {}),
      date: record.date,
      ...(record.imageUrl !== undefined ? { imageUrl: record.imageUrl } : {}),
      createdAt: record.createdAt,
    };
    return transaction;
  }
  throw new Error(`Record does not match entity type ${entityType}.`);
}

export function fromSyncRecordDTO(
  entityType: EntityType,
  dto: SyncRecordDTO,
): EntityRecord {
  if (entityType === "wallet" && "name" in dto && "currency" in dto) {
    return {
      id: dto.id,
      name: dto.name,
      currency: dto.currency,
      type: dto.type,
      isActive: dto.isActive,
      createdAt: dto.createdAt,
    };
  }
  if (entityType === "category" && "name" in dto && !("currency" in dto)) {
    return {
      id: dto.id,
      name: dto.name,
      type: dto.type,
      isActive: dto.isActive,
      createdAt: dto.createdAt,
    };
  }
  if (entityType === "transaction" && "walletId" in dto) {
    return {
      id: dto.id,
      walletId: dto.walletId,
      walletName: dto.walletName,
      type: dto.type,
      amount: dto.amount,
      currency: dto.currency,
      categoryId: dto.categoryId,
      categoryName: dto.categoryName,
      ...(dto.description !== undefined
        ? { description: dto.description }
        : {}),
      date: dto.date,
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
      createdAt: dto.createdAt,
    };
  }
  throw new Error(`Sync record does not match entity type ${entityType}.`);
}

export function toSyncOperationDTO(
  operation: SyncOperation,
): SyncOperationDTO {
  return {
    operationId: operation.operationId,
    entityType: operation.entityType,
    action: operation.action,
    id: operation.id,
    updatedAt: operation.updatedAt,
    ...(operation.record
      ? {
          record: toSyncRecordDTO(operation.entityType, operation.record),
        }
      : {}),
  };
}
