/// <reference types="node" />

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import type { SQLiteBindValue } from "expo-sqlite";
import type { SyncDatabase } from "@/db/database";
import { SyncRepository } from "@/features/sync/repository";
import type { SyncRequestDTO, SyncResponseDTO } from "@/features/sync/dto";
import type { CategoryRecord, TransactionRecord, WalletRecord } from "@/features/sync/types";

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(),
}));

const { openDatabaseAsync } = jest.requireMock<{
  openDatabaseAsync: jest.Mock<(name: string) => Promise<SyncDatabase>>;
}>("expo-sqlite");

const scope = { environment: "local", accountId: "account" };
const otherScope = { environment: "local", accountId: "other" };
const createdAt = "2026-12-01T00:00:00.000Z";
const wallet: WalletRecord = {
  id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
  name: "Cash",
  currency: "THB",
  type: "DEBIT",
  isActive: true,
  createdAt,
};
const category: CategoryRecord = {
  id: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
  name: "Food",
  type: "EXPENSE",
  isActive: false,
  createdAt,
};
const record: TransactionRecord = {
  id: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
  walletId: wallet.id,
  walletName: wallet.name,
  type: "EXPENSE",
  amount: -42.5,
  currency: "THB",
  categoryId: category.id,
  categoryName: category.name,
  description: "",
  date: "2026-12-01",
  imageUrl: "https://example.test/image",
  createdAt,
};

function createNativeDatabase() {
  const native = new DatabaseSync(":memory:");
  const params = (values: SQLiteBindValue[]): SQLInputValue[] =>
    values.map((value) =>
      typeof value === "boolean"
        ? Number(value)
        : value instanceof ArrayBuffer ? new Uint8Array(value) : value,
    );
  const database: SyncDatabase = {
    execAsync: async (sql) => { native.exec(sql); },
    runAsync: async (sql, ...values) => {
      const result = native.prepare(sql).run(...params(values));
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid),
      };
    },
    getFirstAsync: async <T>(sql: string, ...values: SQLiteBindValue[]) =>
      (native.prepare(sql).get(...params(values)) as T | undefined) ?? null,
    getAllAsync: async <T>(sql: string, ...values: SQLiteBindValue[]) =>
      native.prepare(sql).all(...params(values)) as T[],
    withTransaction: async (task) => {
      native.exec("BEGIN");
      try {
        await task(database);
        native.exec("COMMIT");
      } catch (error) {
        native.exec("ROLLBACK");
        throw error;
      }
    },
  };
  return {
    native,
    database: {
      ...database,
      withExclusiveTransactionAsync: database.withTransaction,
    },
  };
}

describe("SyncRepository with SQLite", () => {
  let native: DatabaseSync;
  let database: SyncDatabase;
  let repository: SyncRepository;
  let nextId: number;

  beforeEach(async () => {
    const connection = createNativeDatabase();
    native = connection.native;
    openDatabaseAsync.mockResolvedValue(connection.database);
    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");
      database = await getSyncDatabase();
    });
    nextId = 0;
    repository = new SyncRepository(
      async () => database,
      () => `00000000-0000-0000-0000-${String(++nextId).padStart(12, "0")}`,
    );
  });

  afterEach(() => {
    native.close();
    openDatabaseAsync.mockReset();
  });

  it("round-trips typed records, scopes lookups, and supports indexed aggregation", async () => {
    await repository.saveRecord(scope, "wallet", wallet, createdAt);
    await repository.saveRecord(scope, "category", category, createdAt);
    await repository.saveRecord(scope, "transaction", record, createdAt);
    await repository.saveRecord(otherScope, "transaction", { ...record, amount: 100 }, createdAt);

    expect((await repository.listRecords(scope)).map((item) => item.record)).toEqual(
      expect.arrayContaining([wallet, category, record]),
    );
    expect(await repository.getRecord(scope, "transaction", record.id)).toMatchObject({
      record,
      deleted: false,
    });
    expect(await repository.getRecord(otherScope, "wallet", wallet.id)).toBeNull();
    expect(await repository.listRecords(scope, "category")).toHaveLength(1);
    expect(native.prepare(
      `SELECT SUM(amount) AS total FROM local_transactions
        WHERE environment = ? AND account_id = ? AND wallet_id = ? AND deleted = 0`,
    ).get(scope.environment, scope.accountId, wallet.id)).toMatchObject({ total: -42.5 });
    const plan = native.prepare(
      `EXPLAIN QUERY PLAN SELECT amount FROM local_transactions
        WHERE environment = ? AND account_id = ? AND wallet_id = ? AND deleted = 0
        ORDER BY date DESC`,
    ).all(scope.environment, scope.accountId, wallet.id);
    expect(plan.some((row) => String(row.detail).includes("local_transactions_wallet_date"))).toBe(true);
  });

  it("retains a newer pending edit when an older acknowledgement and pull arrive", async () => {
    await repository.saveRecord(scope, "wallet", wallet, createdAt);
    const [oldOperation] = await repository.getOutboxBatch(scope);
    const edited = { ...wallet, name: "New name" };
    await repository.saveRecord(scope, "wallet", edited, "2026-12-02T00:00:00.000Z");
    const response: SyncResponseDTO = {
      version: 1,
      cursor: "cursor",
      results: [{
        operationId: oldOperation.operationId, entityType: "wallet", id: wallet.id,
        status: "accepted", updatedAt: createdAt, revision: 1, deleted: false, record: wallet,
      }],
      changes: [{
        entityType: "wallet", id: wallet.id, updatedAt: createdAt,
        revision: 1, deleted: false, record: wallet,
      }],
    };

    await repository.applySyncPage(scope, { version: 1, operations: [oldOperation] }, response);

    expect(await repository.getRecord(scope, "wallet", wallet.id)).toMatchObject({ record: edited });
    expect(await repository.getOutboxBatch(scope)).toMatchObject([{ record: edited }]);
    expect(await database.getFirstAsync<{ revision: number }>(
      "SELECT revision FROM server_shadow WHERE environment = ? AND account_id = ? AND id = ?",
      scope.environment, scope.accountId, wallet.id,
    )).toMatchObject({ revision: 1 });
    expect(await repository.getSyncState(scope)).toEqual({ cursor: "cursor" });
  });

  it.each([false, true])(
    "reconciles an older acknowledgement with a newer shadow (deleted=%s)",
    async (deleted) => {
      const draft = { ...wallet, name: "Local draft" };
      const serverRecord = { ...wallet, name: "Server version" };
      const serverUpdatedAt = "2026-12-03T00:00:00.000Z";
      await repository.saveRecord(scope, "wallet", draft, createdAt);
      const [operation] = await repository.getOutboxBatch(scope);
      await repository.applySyncPage(scope, { version: 1, operations: [] }, {
        version: 1, cursor: "newer", results: [], changes: [{
          entityType: "wallet", id: wallet.id, updatedAt: serverUpdatedAt,
          revision: 2, deleted, ...(deleted ? {} : { record: serverRecord }),
        }],
      });
      await repository.applySyncPage(scope, { version: 1, operations: [] }, {
        version: 1, cursor: "older-pull", results: [], changes: [{
          entityType: "wallet", id: wallet.id, updatedAt: createdAt,
          revision: 1, deleted: false, record: draft,
        }],
      });
      expect(await repository.getRecord(scope, "wallet", wallet.id)).toMatchObject({
        record: draft,
      });
      expect(await repository.getOutboxCount(scope)).toBe(1);

      await repository.applySyncPage(scope, { version: 1, operations: [operation] }, {
        version: 1, cursor: "acknowledged", changes: [], results: [{
          operationId: operation.operationId, entityType: "wallet", id: wallet.id,
          status: "accepted", updatedAt: createdAt, revision: 1, deleted: false, record: draft,
        }],
      });

      const local = await repository.getRecord(scope, "wallet", wallet.id);
      if (deleted) {
        expect(local).toBeNull();
      } else {
        expect(local).toMatchObject({
          record: serverRecord, updatedAt: serverUpdatedAt, deleted: false,
        });
      }
      expect(await repository.getOutboxCount(scope)).toBe(0);
      expect(await database.getFirstAsync<{ revision: number; deleted: number }>(
        "SELECT revision, deleted FROM server_shadow WHERE environment = ? AND account_id = ? AND id = ?",
        scope.environment, scope.accountId, wallet.id,
      )).toMatchObject({ revision: 2, deleted: deleted ? 1 : 0 });
      expect(await repository.getSyncState(scope)).toEqual({ cursor: "acknowledged" });
    },
  );

  it("applies remote records and ignores an older change after a tombstone", async () => {
    await repository.applySyncPage(scope, { version: 1, operations: [] }, {
      version: 1, cursor: "first", results: [], changes: [
        { entityType: "wallet", id: wallet.id, updatedAt: createdAt, revision: 1, deleted: false, record: wallet },
        { entityType: "category", id: category.id, updatedAt: createdAt, revision: 2, deleted: false, record: category },
        { entityType: "transaction", id: record.id, updatedAt: createdAt, revision: 3, deleted: false, record },
      ],
    });
    expect((await repository.listRecords(scope)).map((item) => item.record)).toEqual(
      expect.arrayContaining([wallet, category, record]),
    );
    await repository.applySyncPage(scope, { version: 1, operations: [] }, {
      version: 1, cursor: "second", results: [], changes: [{
        entityType: "wallet", id: wallet.id, updatedAt: "2026-12-02T00:00:00.000Z",
        revision: 4, deleted: true,
      }],
    });
    await repository.applySyncPage(scope, { version: 1, operations: [] }, {
      version: 1, cursor: "third", results: [], changes: [{
        entityType: "wallet", id: wallet.id, updatedAt: createdAt,
        revision: 1, deleted: false, record: wallet,
      }],
    });
    expect(await repository.getRecord(scope, "wallet", wallet.id)).toBeNull();
    expect(await repository.listRecords(scope)).toHaveLength(2);
  });

  it("retains rejected deletes and applies a later tombstone after retry", async () => {
    await repository.saveRecord(scope, "transaction", record, createdAt);
    await repository.deleteRecord(scope, "transaction", record.id, "2026-12-02T00:00:00.000Z");
    const [operation] = await repository.getOutboxBatch(scope);
    const request: SyncRequestDTO = { version: 1, operations: [operation] };
    await repository.applySyncPage(scope, request, {
      version: 1, cursor: "first", changes: [{
        entityType: "transaction", id: record.id, updatedAt: createdAt,
        revision: 1, deleted: false, record,
      }],
      results: [{
        operationId: operation.operationId, entityType: "transaction", id: record.id,
        status: "rejected", code: "denied", message: "Delete denied",
      }],
    });

    expect(await repository.listRecords(scope, "transaction")).toMatchObject([
      { record, deleted: true, error: "Delete denied" },
    ]);
    expect(await repository.getRejectedOperations(scope)).toHaveLength(1);
    await repository.deleteRecord(scope, "transaction", record.id, "2026-12-03T00:00:00.000Z");
    const [retry] = await repository.getOutboxBatch(scope);
    await repository.applySyncPage(scope, { version: 1, operations: [retry] }, {
      version: 1, cursor: "second", changes: [],
      results: [{
        operationId: retry.operationId, entityType: "transaction", id: record.id,
        status: "accepted", updatedAt: retry.updatedAt, revision: 2, deleted: true,
      }],
    });

    expect(await repository.getRecord(scope, "transaction", record.id)).toBeNull();
    expect(await repository.listRecords(scope, "transaction")).toEqual([]);
    expect(await database.getFirstAsync<{ deleted: number }>(
      "SELECT deleted FROM local_transactions WHERE environment = ? AND account_id = ? AND id = ?",
      scope.environment, scope.accountId, record.id,
    )).toMatchObject({ deleted: 1 });
  });

  it("keeps a rejected draft until it is corrected locally", async () => {
    await repository.saveRecord(scope, "category", category, createdAt);
    const [operation] = await repository.getOutboxBatch(scope);
    await repository.applySyncPage(scope, { version: 1, operations: [operation] }, {
      version: 1, cursor: "first", changes: [], results: [{
        operationId: operation.operationId, entityType: "category", id: category.id,
        status: "rejected", code: "invalid", message: "Invalid category",
      }],
    });
    expect(await repository.getRecord(scope, "category", category.id)).toMatchObject({
      record: category, error: "Invalid category",
    });
    expect(await repository.getOutboxBatch(scope)).toEqual([]);
    const corrected = { ...category, name: "Corrected" };
    await repository.saveRecord(scope, "category", corrected, "2026-12-02T00:00:00.000Z");
    expect(await repository.getRecord(scope, "category", category.id)).toEqual({
      entityType: "category", record: corrected, updatedAt: "2026-12-02T00:00:00.000Z", deleted: false,
    });
    expect(await repository.getRejectedOperations(scope)).toEqual([]);
    expect(await repository.getOutboxBatch(scope)).toMatchObject([{ record: corrected }]);
  });

  it("rolls back the entity write when the outbox write fails", async () => {
    const fixedIdRepository = new SyncRepository(
      async () => database,
      () => "00000000-0000-0000-0000-000000000001",
    );
    await fixedIdRepository.saveRecord(scope, "wallet", wallet, createdAt);
    await expect(
      fixedIdRepository.saveRecord(scope, "category", category, createdAt),
    ).rejects.toThrow();
    expect(await repository.getRecord(scope, "category", category.id)).toBeNull();
    expect(await repository.getOutboxCount(scope)).toBe(1);
  });

  it("rolls back an entire sync page if a later record is invalid", async () => {
    await expect(repository.applySyncPage(scope, { version: 1, operations: [] }, {
      version: 1, cursor: "failed", results: [], changes: [
        { entityType: "wallet", id: wallet.id, updatedAt: createdAt, revision: 1, deleted: false, record: wallet },
        { entityType: "category", id: category.id, updatedAt: createdAt, revision: 2, deleted: false, record: { ...wallet, id: category.id } },
      ],
    })).rejects.toThrow("does not match entity type");
    expect(await repository.listRecords(scope)).toEqual([]);
    expect(await repository.getSyncState(scope)).toEqual({});
    expect(await database.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) AS count FROM server_shadow",
    )).toMatchObject({ count: 0 });
  });

  it("rejects a non-deleted remote version without a record", async () => {
    await expect(repository.applySyncPage(scope, { version: 1, operations: [] }, {
      version: 1, cursor: "failed", results: [], changes: [{
        entityType: "wallet", id: wallet.id, updatedAt: createdAt, revision: 1, deleted: false,
      }],
    })).rejects.toThrow("matching record");
    expect(await repository.getSyncState(scope)).toEqual({});
  });
});
