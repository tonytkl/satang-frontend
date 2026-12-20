import { describe, expect, it } from "@jest/globals";
import {
  fromSyncRecordDTO,
  toSyncOperationDTO,
} from "@/features/sync/mappers";
import type { TransactionRecord } from "@/features/sync/types";

const transaction: TransactionRecord = {
  id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
  walletId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
  walletName: "Cash",
  type: "EXPENSE",
  amount: 42,
  currency: "THB",
  categoryId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
  categoryName: "Food",
  date: "2026-12-01",
  createdAt: "2026-12-01T00:00:00.000Z",
};

describe("sync DTO mappings", () => {
  it("maps local operations into the exact transaction wire shape", () => {
    const operation = toSyncOperationDTO({
      operationId: "12a67b93-06e3-48dd-a73a-d684b57bb351",
      entityType: "transaction",
      action: "upsert",
      id: transaction.id,
      updatedAt: "2026-12-01T01:00:00.000Z",
      record: transaction,
    });

    expect(operation).toEqual({
      operationId: "12a67b93-06e3-48dd-a73a-d684b57bb351",
      entityType: "transaction",
      action: "upsert",
      id: transaction.id,
      updatedAt: "2026-12-01T01:00:00.000Z",
      record: transaction,
    });
  });

  it("maps remote DTOs back into local domain records", () => {
    expect(fromSyncRecordDTO("transaction", transaction)).toEqual(transaction);
  });
});
