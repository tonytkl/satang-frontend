import type { EntityType } from "@/features/sync/types";

export type WalletDTO = {
  id: string;
  name: string;
  currency: string;
  type: "DEBIT" | "CREDIT" | "INVESTMENT";
  isActive: boolean;
  createdAt: string;
};

export type CategoryDTO = {
  id: string;
  name: string;
  type: "INCOME" | "EXPENSE" | "TRANSFER";
  isActive: boolean;
  createdAt: string;
};

export type TransactionDTO = {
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

export type SyncRecordDTO = WalletDTO | CategoryDTO | TransactionDTO;

export type SyncOperationDTO = {
  operationId: string;
  entityType: EntityType;
  action: "upsert" | "delete";
  id: string;
  updatedAt: string;
  record?: SyncRecordDTO;
};

export type MutationResultDTO = {
  operationId: string;
  entityType: EntityType;
  id: string;
  status: "accepted" | "conflict" | "rejected";
  code?: string;
  message?: string;
  updatedAt?: string;
  revision?: number;
  deleted?: boolean;
  record?: SyncRecordDTO;
};

export type RemoteChangeDTO = {
  revision: number;
  entityType: EntityType;
  id: string;
  updatedAt: string;
  deleted: boolean;
  record?: SyncRecordDTO;
};

export type SyncRequestDTO = {
  version: 1;
  cursor?: string;
  continuation?: string;
  operations: SyncOperationDTO[];
};

export type SyncResponseDTO = {
  version: 1;
  cursor: string;
  continuation?: string;
  results: MutationResultDTO[];
  changes: RemoteChangeDTO[];
};
