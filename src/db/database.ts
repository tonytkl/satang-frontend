import {
  openDatabaseAsync,
  type SQLiteBindValue,
  type SQLiteDatabase,
  type SQLiteRunResult,
} from "expo-sqlite";
import { Platform } from "react-native";

export interface SyncDatabase {
  execAsync(source: string): Promise<void>;
  runAsync(
    source: string,
    ...params: SQLiteBindValue[]
  ): Promise<SQLiteRunResult>;
  getFirstAsync<T>(
    source: string,
    ...params: SQLiteBindValue[]
  ): Promise<T | null>;
  getAllAsync<T>(source: string, ...params: SQLiteBindValue[]): Promise<T[]>;
  withTransaction(
    task: (transaction: SyncDatabase) => Promise<void>,
  ): Promise<void>;
}

type SQLiteConnection = Pick<
  SQLiteDatabase,
  "execAsync" | "runAsync" | "getFirstAsync" | "getAllAsync"
>;

function adaptConnection(database: SQLiteConnection): SyncDatabase {
  return {
    execAsync: (source) => database.execAsync(source),
    runAsync: (source, ...params) => database.runAsync(source, ...params),
    getFirstAsync: (source, ...params) =>
      database.getFirstAsync(source, ...params),
    getAllAsync: (source, ...params) => database.getAllAsync(source, ...params),
    withTransaction: () =>
      Promise.reject(new Error("Nested transactions are not supported.")),
  };
}

function adaptDatabase(database: SQLiteDatabase): SyncDatabase {
  let transactionQueue = Promise.resolve();
  const enqueueTransaction = (task: () => Promise<void>): Promise<void> => {
    const transaction = transactionQueue.then(task);
    transactionQueue = transaction.then(
      () => undefined,
      () => undefined,
    );
    return transaction;
  };

  return {
    ...adaptConnection(database),
    withTransaction: (task) =>
      enqueueTransaction(() =>
        database.withExclusiveTransactionAsync((transaction) =>
          task(adaptConnection(transaction)),
        ),
      ),
  };
}

let databasePromise: Promise<SyncDatabase> | undefined;
export const DB_NAME = "satang-sync.db";

// Append only: each index is the version before that migration.
const MIGRATIONS: readonly string[] = [
  `
    CREATE TABLE IF NOT EXISTS local_wallets (
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      id TEXT NOT NULL,
      name TEXT,
      currency TEXT,
      type TEXT,
      is_active INTEGER,
      created_at TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL,
      error_code TEXT,
      error_message TEXT,
      PRIMARY KEY (environment, account_id, id)
    );
    CREATE TABLE IF NOT EXISTS local_categories (
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      id TEXT NOT NULL,
      name TEXT,
      type TEXT,
      is_active INTEGER,
      created_at TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL,
      error_code TEXT,
      error_message TEXT,
      PRIMARY KEY (environment, account_id, id)
    );
    CREATE TABLE IF NOT EXISTS local_transactions (
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      id TEXT NOT NULL,
      wallet_id TEXT,
      wallet_name TEXT,
      type TEXT,
      amount REAL,
      currency TEXT,
      category_id TEXT,
      category_name TEXT,
      description TEXT,
      date TEXT,
      image_url TEXT,
      created_at TEXT,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL,
      error_code TEXT,
      error_message TEXT,
      PRIMARY KEY (environment, account_id, id)
    );
    CREATE INDEX IF NOT EXISTS local_transactions_date
      ON local_transactions(environment, account_id, deleted, date DESC);
    CREATE INDEX IF NOT EXISTS local_transactions_wallet_date
      ON local_transactions(environment, account_id, wallet_id, deleted, date DESC);
    CREATE TABLE IF NOT EXISTS server_shadow (
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      id TEXT NOT NULL,
      record_json TEXT,
      updated_at TEXT NOT NULL,
      revision INTEGER NOT NULL,
      deleted INTEGER NOT NULL,
      PRIMARY KEY (environment, account_id, entity_type, id)
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      operation_id TEXT PRIMARY KEY NOT NULL,
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      action TEXT NOT NULL,
      id TEXT NOT NULL,
      record_json TEXT,
      updated_at TEXT NOT NULL,
      error_code TEXT,
      error_message TEXT
    );
    CREATE INDEX IF NOT EXISTS sync_outbox_scope
      ON sync_outbox(environment, account_id, error_code);
    CREATE INDEX IF NOT EXISTS sync_outbox_entity
      ON sync_outbox(environment, account_id, entity_type, id);
    CREATE TABLE IF NOT EXISTS sync_state (
      environment TEXT NOT NULL,
      account_id TEXT NOT NULL,
      cursor TEXT,
      continuation TEXT,
      PRIMARY KEY (environment, account_id)
    );
  `,
  `
    UPDATE local_transactions
       SET amount = -abs(amount)
     WHERE upper(type) = 'EXPENSE' AND amount > 0;
    UPDATE local_transactions
       SET amount = abs(amount)
     WHERE upper(type) = 'INCOME' AND amount < 0;
    UPDATE sync_outbox
       SET record_json = json_set(
         record_json,
         '$.amount',
         -abs(json_extract(record_json, '$.amount'))
       )
     WHERE entity_type = 'transaction'
       AND action = 'upsert'
       AND record_json IS NOT NULL
       AND upper(json_extract(record_json, '$.type')) = 'EXPENSE'
       AND json_extract(record_json, '$.amount') > 0;
    UPDATE sync_outbox
       SET record_json = json_set(
         record_json,
         '$.amount',
         abs(json_extract(record_json, '$.amount'))
       )
     WHERE entity_type = 'transaction'
       AND action = 'upsert'
       AND record_json IS NOT NULL
       AND upper(json_extract(record_json, '$.type')) = 'INCOME'
       AND json_extract(record_json, '$.amount') < 0;
    UPDATE server_shadow
       SET record_json = json_set(
         record_json,
         '$.amount',
         -abs(json_extract(record_json, '$.amount'))
       )
     WHERE entity_type = 'transaction'
       AND record_json IS NOT NULL
       AND upper(json_extract(record_json, '$.type')) = 'EXPENSE'
       AND json_extract(record_json, '$.amount') > 0;
    UPDATE server_shadow
       SET record_json = json_set(
         record_json,
         '$.amount',
         abs(json_extract(record_json, '$.amount'))
       )
     WHERE entity_type = 'transaction'
       AND record_json IS NOT NULL
       AND upper(json_extract(record_json, '$.type')) = 'INCOME'
       AND json_extract(record_json, '$.amount') < 0;
  `,
];

export function getSyncDatabase(): Promise<SyncDatabase> {
  if (Platform.OS === "web") {
    return Promise.reject(new Error("The sync database is unavailable on web."));
  }

  if (!databasePromise) {
    databasePromise = (async () => {
      try {
        return await openAndMigrateDatabase();
      } catch (error) {
        databasePromise = undefined;
        throw error;
      }
    })();
  }

  return databasePromise;
}

async function openAndMigrateDatabase(): Promise<SyncDatabase> {
  const database = await openDatabaseAsync(DB_NAME);
  await database.execAsync("PRAGMA journal_mode = WAL");
  const adapted = adaptDatabase(database);
  const version = await adapted.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );

  for (
    let migrationIndex = version?.user_version ?? 0;
    migrationIndex < MIGRATIONS.length;
    migrationIndex += 1
  ) {
    await adapted.withTransaction(async (transaction) => {
      await transaction.execAsync(MIGRATIONS[migrationIndex]);
      await transaction.execAsync(`PRAGMA user_version = ${migrationIndex + 1}`);
    });
  }

  return adapted;
}
