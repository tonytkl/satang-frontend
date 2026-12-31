import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: jest.fn(),
}));

function createNativeDatabase(version: number) {
  const transaction = {
    execAsync: jest.fn<(source: string) => Promise<void>>().mockResolvedValue(undefined),
  };
  const database = {
    execAsync: jest.fn<(source: string) => Promise<void>>().mockResolvedValue(undefined),
    getFirstAsync: jest
      .fn<(source: string) => Promise<{ user_version: number }>>()
      .mockResolvedValue({ user_version: version }),
    withExclusiveTransactionAsync: jest.fn(
      async (task: (connection: typeof transaction) => Promise<void>) =>
        task(transaction),
    ),
  };

  return { database, transaction };
}

type MockSQLite = {
  openDatabaseAsync: jest.Mock<
    (name: string) => Promise<ReturnType<typeof createNativeDatabase>["database"]>
  >;
};

const { openDatabaseAsync } = jest.requireMock<MockSQLite>("expo-sqlite");

describe("getSyncDatabase", () => {
  beforeEach(() => {
    openDatabaseAsync.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("provides a web module without loading expo-sqlite", async () => {
    const { getSyncDatabase } =
      jest.requireActual<typeof import("@/db/database.web")>(
        "@/db/database.web",
      );

    await expect(getSyncDatabase()).rejects.toThrow(
      "The sync database is unavailable on web.",
    );
    expect(openDatabaseAsync).not.toHaveBeenCalled();
  });

  it("does not initialize the database on web", async () => {
    await jest.isolateModulesAsync(async () => {
      const isolatedPlatform =
        jest.requireActual<typeof import("react-native")>("react-native").Platform;
      jest.replaceProperty(isolatedPlatform, "OS", "web");
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");

      await expect(getSyncDatabase()).rejects.toThrow(
        "The sync database is unavailable on web.",
      );
      expect(openDatabaseAsync).not.toHaveBeenCalled();
    });
  });

  it("initializes a fresh database once and migrates inside a transaction", async () => {
    const { database, transaction } = createNativeDatabase(0);
    openDatabaseAsync.mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");
      const firstOpen = getSyncDatabase();
      const secondOpen = getSyncDatabase();
      expect(firstOpen).toBe(secondOpen);
      const [first, second] = await Promise.all([
        firstOpen,
        secondOpen,
      ]);

      expect(first).toBe(second);
      expect(openDatabaseAsync).toHaveBeenCalledTimes(1);
      expect(openDatabaseAsync).toHaveBeenCalledWith("satang-sync.db");
      expect(database.execAsync).toHaveBeenCalledWith("PRAGMA journal_mode = WAL");
      expect(database.getFirstAsync).toHaveBeenCalledWith("PRAGMA user_version");
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(2);
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS local_wallets"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS local_categories"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS local_transactions"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS server_shadow"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS sync_outbox"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("CREATE TABLE IF NOT EXISTS sync_state"),
      );
      expect(transaction.execAsync).toHaveBeenCalledWith(
        expect.stringContaining("UPDATE local_transactions"),
      );
      expect(transaction.execAsync).toHaveBeenCalledTimes(4);
      expect(transaction.execAsync).toHaveBeenNthCalledWith(
        2,
        "PRAGMA user_version = 1",
      );
      expect(transaction.execAsync).toHaveBeenNthCalledWith(
        4,
        "PRAGMA user_version = 2",
      );
    });
  });

  it("does not rerun the migration when the database is already current", async () => {
    const { database, transaction } = createNativeDatabase(2);
    openDatabaseAsync.mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");
      await getSyncDatabase();

      expect(database.getFirstAsync).toHaveBeenCalledWith("PRAGMA user_version");
      expect(database.withExclusiveTransactionAsync).not.toHaveBeenCalled();
      expect(transaction.execAsync).not.toHaveBeenCalled();
    });
  });

  it("serializes overlapping transactions", async () => {
    const { database } = createNativeDatabase(2);
    openDatabaseAsync.mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");
      const syncDatabase = await getSyncDatabase();
      let releaseFirstTransaction: () => void = () => undefined;
      const firstTransactionBlocked = new Promise<void>((resolve) => {
        releaseFirstTransaction = resolve;
      });

      const first = syncDatabase.withTransaction(async () => {
        await firstTransactionBlocked;
      });
      const second = syncDatabase.withTransaction(async () => undefined);

      await Promise.resolve();
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(1);

      releaseFirstTransaction();
      await Promise.all([first, second]);
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(2);
    });
  });

  it("continues the transaction queue after a failure", async () => {
    const { database } = createNativeDatabase(1);
    openDatabaseAsync.mockResolvedValue(database);
    const transactionError = new Error("transaction failed");

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");
      const syncDatabase = await getSyncDatabase();

      await expect(
        syncDatabase.withTransaction(async () => {
          throw transactionError;
        }),
      ).rejects.toBe(transactionError);
      await expect(
        syncDatabase.withTransaction(async () => undefined),
      ).resolves.toBeUndefined();
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(3);
    });
  });

  it("surfaces migration failures and retries initialization on the next call", async () => {
    const { database, transaction } = createNativeDatabase(0);
    const migrationError = new Error("migration failed");
    transaction.execAsync.mockRejectedValueOnce(migrationError);
    openDatabaseAsync.mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");

      await expect(getSyncDatabase()).rejects.toBe(migrationError);
      expect(transaction.execAsync).toHaveBeenCalledTimes(1);
      await expect(getSyncDatabase()).resolves.toBeDefined();
      expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(3);
    });
  });

  it("surfaces version update failures and retries the migration", async () => {
    const { database, transaction } = createNativeDatabase(0);
    const versionError = new Error("version update failed");
    transaction.execAsync
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(versionError);
    openDatabaseAsync.mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");

      await expect(getSyncDatabase()).rejects.toBe(versionError);
      expect(transaction.execAsync).toHaveBeenNthCalledWith(
        2,
        "PRAGMA user_version = 1",
      );
      await expect(getSyncDatabase()).resolves.toBeDefined();
      expect(database.withExclusiveTransactionAsync).toHaveBeenCalledTimes(3);
    });
  });

  it("retries initialization when opening the database throws synchronously", async () => {
    const { database } = createNativeDatabase(1);
    const openError = new Error("opening failed");
    openDatabaseAsync
      .mockImplementationOnce(() => {
        throw openError;
      })
      .mockResolvedValue(database);

    await jest.isolateModulesAsync(async () => {
      const { getSyncDatabase } =
        jest.requireActual<typeof import("@/db/database")>("@/db/database");

      await expect(getSyncDatabase()).rejects.toBe(openError);
      await expect(getSyncDatabase()).resolves.toBeDefined();
      expect(openDatabaseAsync).toHaveBeenCalledTimes(2);
    });
  });
});
