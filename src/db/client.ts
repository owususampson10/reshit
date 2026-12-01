import { drizzle } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { openDatabaseAsync } from "expo-sqlite";

import migrations from "./migrations/migrations";
import * as schema from "./schema";

/**
 * Opens the database and brings it up to date. Opening is async because on web
 * the SQLite worker has to load first; every call after that can be sync.
 */
export async function openDb() {
  // enableChangeListener lets useLiveQuery refresh the screen.
  const sqlite = await openDatabaseAsync("reshit.db", {
    enableChangeListener: true,
  });
  await sqlite.execAsync("PRAGMA foreign_keys = ON");

  // Transactions must use a synchronous callback. An async one commits too early.
  const db = drizzle(sqlite, { schema });
  await migrate(db, migrations);
  return db;
}

export type Db = Awaited<ReturnType<typeof openDb>>;
