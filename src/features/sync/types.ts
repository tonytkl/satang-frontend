export type EntityType = "wallet" | "category" | "transaction";
export type EntityAction = "upsert" | "delete";

export type { BackendScope as SyncScope } from "@/shared/config/config";

export type WalletRecord = {
  id: string;
  name: string;
  currency: string;
  type: "DEBIT" | "CREDIT" | "INVESTMENT";
  isActive: boolean;
  createdAt: string;
};

export type CategoryRecord = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  isActive: boolean;
  createdAt: string;
};

export type TransactionRecord = {
  id: string;
  walletId: string;
  walletName: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  amount: number;
  currency: string;
  categoryId: string;
  categoryName: string;
  description?: string;
  date: string;
  imageUrl?: string;
  createdAt: string;
};

export type EntityRecord =
  | WalletRecord
  | CategoryRecord
  | TransactionRecord;

export type SyncOperation = {
  operationId: string;
  entityType: EntityType;
  action: EntityAction;
  id: string;
  updatedAt: string;
  record?: EntityRecord;
};

export type LocalRecord<T extends EntityRecord = EntityRecord> = {
  entityType: EntityType;
  record: T;
  updatedAt: string;
  deleted: boolean;
  error?: string;
};

export type SyncState = {
  cursor?: string;
  continuation?: string;
};

export type RejectedOperation = {
  operationId: string;
  entityType: EntityType;
  id: string;
  message: string;
};
