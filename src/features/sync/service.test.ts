import { describe, expect, it, jest } from "@jest/globals";
import { Buffer } from "buffer";
import { MAX_SYNC_RECORD_BYTES } from "@/features/sync/api";
import type { SyncRepositoryPort } from "@/features/sync/repository";
import { createSampleData, editLocalRecord } from "@/features/sync/service";
import type { LocalRecord, SyncScope, TransactionRecord } from "@/features/sync/types";

const scope: SyncScope = {
  environment: "local-sam",
  accountId: "local-user",
};
const createdAt = "2026-12-01T00:00:00.000Z";

function createRepository(
  overrides: Partial<SyncRepositoryPort> = {},
): SyncRepositoryPort {
  return {
    listRecords: async () => [],
    getRecord: async () => null,
    saveRecord: async () => undefined,
    deleteRecord: async () => undefined,
    getOutboxBatch: async () => [],
    getOutboxCount: async () => 0,
    getSyncState: async () => ({}),
    getRejectedOperations: async () => [],
    applySyncPage: async () => undefined,
    ...overrides,
  };
}

// TODO: Remove or replace these tests when the prototype service actions are retired.
describe("local data service", () => {
  it("creates valid wallet, category, and transaction records with client IDs", async () => {
    const saveRecord = jest.fn<SyncRepositoryPort["saveRecord"]>(
      async () => undefined,
    );
    const repository = createRepository({ saveRecord });
    const ids = [
      "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
      "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
      "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
    ];

    await createSampleData(
      repository,
      scope,
      () => ids.shift() ?? "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
      () => createdAt,
    );

    expect(saveRecord).toHaveBeenCalledTimes(3);
    expect(saveRecord.mock.calls.map((call) => call[1])).toEqual([
      "wallet",
      "category",
      "transaction",
    ]);
    const transaction = saveRecord.mock.calls[2][2];
    expect(transaction).toMatchObject({
      walletId: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
      categoryId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
      amount: 42,
    });
  });

  it("edits a local record while preserving its original creation time", async () => {
    const wallet: LocalRecord = {
      entityType: "wallet",
      record: {
        id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
        name: "Cash",
        currency: "THB",
        type: "DEBIT",
        isActive: true,
        createdAt,
      },
      updatedAt: createdAt,
      deleted: false,
    };
    const saveRecord = jest.fn<SyncRepositoryPort["saveRecord"]>(
      async () => undefined,
    );
    const repository = createRepository({
      getRecord: async () => wallet,
      saveRecord,
    });

    await editLocalRecord(
      repository,
      scope,
      "wallet",
      wallet.record.id,
      () => "2026-12-02T00:00:00.000Z",
    );

    expect(saveRecord).toHaveBeenCalledWith(
      scope,
      "wallet",
      expect.objectContaining({
        name: "Cash (edited)",
        createdAt,
      }),
      "2026-12-02T00:00:00.000Z",
    );
  });

  it.each([MAX_SYNC_RECORD_BYTES, MAX_SYNC_RECORD_BYTES + 1])(
    "validates the edited transaction's encoded size of %i bytes before saving",
    async (editedSize) => {
      const transaction: TransactionRecord = {
        id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
        walletId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
        walletName: "Cash",
        type: "EXPENSE",
        amount: 42,
        currency: "THB",
        categoryId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
        categoryName: "Food",
        description: "\"\\\n€",
        date: "2026-12-01",
        createdAt,
      };
      const initialSize = Buffer.byteLength(JSON.stringify({
        ...transaction,
        description: `Edited: ${transaction.description}`,
      }), "utf8");
      transaction.description += "x".repeat(editedSize - initialSize);
      const edited = { ...transaction, description: `Edited: ${transaction.description}` };
      expect(Buffer.byteLength(JSON.stringify(transaction), "utf8")).toBeLessThanOrEqual(MAX_SYNC_RECORD_BYTES);
      expect(Buffer.byteLength(JSON.stringify(edited), "utf8")).toBe(editedSize);

      const saveRecord = jest.fn<SyncRepositoryPort["saveRecord"]>(async () => undefined);
      const repository = createRepository({
        getRecord: async () => ({
          entityType: "transaction", record: transaction, updatedAt: createdAt, deleted: false,
        }),
        saveRecord,
      });

      const edit = editLocalRecord(repository, scope, "transaction", transaction.id, () => createdAt);
      if (editedSize > MAX_SYNC_RECORD_BYTES) {
        await expect(edit).rejects.toThrow("16 KiB");
        expect(saveRecord).not.toHaveBeenCalled();
      } else {
        await expect(edit).resolves.toBeUndefined();
        expect(saveRecord).toHaveBeenCalledWith(scope, "transaction", edited, createdAt);
      }
    },
  );
});
