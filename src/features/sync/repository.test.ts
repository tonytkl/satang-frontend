import { describe, expect, it, jest } from "@jest/globals";
import type { SQLiteBindValue } from "expo-sqlite";
import type { SyncDatabase } from "@/db/database";
import type { SyncResponseDTO } from "@/features/sync/dto";
import {
  subscribeToRecordChanges,
  subscribeToSyncCommits,
} from "@/features/sync/events";
import { SyncRepository } from "@/features/sync/repository";
import type { SyncOperation } from "@/features/sync/types";

function createDatabase() {
  const statements: { sql: string; params: SQLiteBindValue[] }[] = [];
  let firstRow: unknown = null;
  const database = {} as SyncDatabase;
  Object.assign(database, {
    execAsync: jest.fn(async () => undefined),
    runAsync: jest.fn(
      async (sql: string, ...params: SQLiteBindValue[]) => {
        statements.push({ sql, params });
        return { changes: 1, lastInsertRowId: 1 };
      },
    ),
    getFirstAsync: jest.fn(async () => firstRow),
    getAllAsync: jest.fn(async () => []),
    withTransaction: jest.fn(async (task: (transaction: SyncDatabase) => Promise<void>) =>
      task(database),
    ),
    setFirstRow: (row: unknown) => {
      firstRow = row;
    },
  });
  return {
    database,
    statements,
    setFirstRow: (row: unknown) => {
      firstRow = row;
    },
  };
}

const scope = { environment: "local-sam", accountId: "local-user" };
const wallet = {
  id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
  name: "Cash",
  currency: "THB",
  type: "DEBIT" as const,
  isActive: true,
  createdAt: "2026-12-01T00:00:00.000Z",
};

describe("SyncRepository", () => {
  it("writes a local record and its stable outbox operation in one transaction", async () => {
    const { database, statements } = createDatabase();
    const repository = new SyncRepository(
      async () => database,
      () => "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      () => "2026-12-01T01:00:00.000Z",
    );
    const listener = jest.fn();
    const unsubscribe = subscribeToRecordChanges(listener);

    try {
      await repository.saveRecord(scope, "wallet", wallet);
    } finally {
      unsubscribe();
    }

    expect(database.withTransaction).toHaveBeenCalledTimes(1);
    expect(statements).toHaveLength(3);
    expect(statements[0].sql).toContain("INSERT INTO local_wallets");
    expect(statements[1].sql).toContain("DELETE FROM sync_outbox");
    expect(statements[2].sql).toContain("INSERT INTO sync_outbox");
    expect(statements[2].params).toContain(
      "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
    );
    expect(statements[2].sql).toContain("'upsert'");
    expect(listener).toHaveBeenCalledWith({
      scope,
      entityType: "wallet",
      id: wallet.id,
    });
  });

  it("rejects an invalid record before opening the database", async () => {
    const openDatabase = jest.fn(async () => createDatabase().database);
    const repository = new SyncRepository(
      openDatabase,
      () => "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      () => "2026-12-01T01:00:00.000Z",
    );

    await expect(
      repository.saveRecord(scope, "wallet", { ...wallet, name: "   " }),
    ).rejects.toThrow("invalid record");
    expect(openDatabase).not.toHaveBeenCalled();
  });

  it("stores expenses as negative amounts in SQLite and the outbox", async () => {
    const { database, statements } = createDatabase();
    const repository = new SyncRepository(
      async () => database,
      () => "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      () => "2026-12-01T01:00:00.000Z",
    );
    const transaction = {
      id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
      walletId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
      walletName: "Cash",
      type: "EXPENSE" as const,
      amount: 42.5,
      currency: "THB",
      categoryId: "f7d4fbd3-0c2e-48ca-86f3-d3cf4f0f3e0f",
      categoryName: "Food",
      date: "2026-12-01",
      createdAt: "2026-12-01T00:00:00.000Z",
    };

    await repository.saveRecord(scope, "transaction", transaction);

    expect(statements[0].params).toContain(-42.5);
    expect(statements[2].params).toContain(
      JSON.stringify({ ...transaction, amount: -42.5 }),
    );
  });

  it("rejects an oversized record before opening the database", async () => {
    const openDatabase = jest.fn(async () => createDatabase().database);
    const repository = new SyncRepository(
      openDatabase,
      () => "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      () => "2026-12-01T01:00:00.000Z",
    );

    await expect(
      repository.saveRecord(scope, "transaction", {
        id: "6f32f7dc-b76b-4e16-9d4c-9a5bed4dab01",
        walletId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
        walletName: "Cash",
        type: "EXPENSE",
        amount: 10,
        currency: "THB",
        categoryId: "f7d4fbd3-0c2e-48ca-86f3-d3cf4f0f3e0f",
        categoryName: "Food",
        description: "x".repeat(16 * 1024),
        date: "2026-12-01",
        createdAt: "2026-12-01T00:00:00.000Z",
      }),
    ).rejects.toThrow("invalid record");
    expect(openDatabase).not.toHaveBeenCalled();
  });

  it("applies an acknowledgement and page cursor in one transaction", async () => {
    const { database, statements, setFirstRow } = createDatabase();
    const operation: SyncOperation = {
      operationId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      entityType: "wallet",
      action: "upsert",
      id: wallet.id,
      updatedAt: "2026-12-01T01:00:00.000Z",
      record: wallet,
    };
    const response: SyncResponseDTO = {
      version: 1,
      cursor: "opaque-cursor",
      results: [
        {
          operationId: operation.operationId,
          entityType: "wallet",
          id: wallet.id,
          status: "accepted",
          updatedAt: operation.updatedAt,
          revision: 1,
          deleted: false,
          record: wallet,
        },
      ],
      changes: [],
    };
    setFirstRow({
      operation_id: operation.operationId,
      entity_type: "wallet",
      action: "upsert",
      id: wallet.id,
      record_json: JSON.stringify(wallet),
      updated_at: operation.updatedAt,
      error_code: null,
      error_message: null,
    });
    const repository = new SyncRepository(async () => database);
    const listener = jest.fn();
    const unsubscribe = subscribeToSyncCommits(listener);

    try {
      await repository.applySyncPage(
        scope,
        { version: 1, operations: [operation] },
        response,
      );
    } finally {
      unsubscribe();
    }

    expect(database.withTransaction).toHaveBeenCalledTimes(1);
    expect(statements.some(({ sql, params }) =>
      sql.includes("DELETE FROM sync_outbox") &&
      params.includes(operation.operationId),
    )).toBe(true);
    expect(statements.at(-1)?.sql).toContain("INSERT INTO sync_state");
    expect(statements.at(-1)?.params).toContain("opaque-cursor");
    expect(listener).toHaveBeenCalledWith({ scope });
  });

  it("rejects an acknowledgement for an operation that was not uploaded", async () => {
    const { database, statements } = createDatabase();
    const operation: SyncOperation = {
      operationId: "1c53cf9d-259c-4f89-9d73-e95bbfc0f5a1",
      entityType: "wallet",
      action: "upsert",
      id: wallet.id,
      updatedAt: "2026-12-01T01:00:00.000Z",
      record: wallet,
    };
    const response: SyncResponseDTO = {
      version: 1,
      cursor: "opaque-cursor",
      results: [
        {
          operationId: "f27e6d3b-30a8-4efb-81bd-b36450cb1ef3",
          entityType: "wallet",
          id: wallet.id,
          status: "accepted",
          updatedAt: operation.updatedAt,
          revision: 1,
          deleted: false,
          record: wallet,
        },
      ],
      changes: [],
    };
    const repository = new SyncRepository(async () => database);

    await expect(
      repository.applySyncPage(
        scope,
        { version: 1, operations: [operation] },
        response,
      ),
    ).rejects.toThrow("Unexpected sync result");

    expect(statements.some(({ sql }) => sql.includes("DELETE FROM sync_outbox"))).toBe(
      false,
    );
  });
});
