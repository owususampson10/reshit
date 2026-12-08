/// <reference types="node" />
import { drizzle } from "drizzle-orm/expo-sqlite/driver";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import migrations from "../migrations/migrations";
import * as schema from "../schema";

// Makes Node's SQLite look like expo-sqlite, so tests run the same Drizzle
// driver and the same migrations as the phone.
export function fakeExpoClient(sqlite: DatabaseSync) {
  return {
    prepareSync(source: string) {
      const run = (params: SQLInputValue[]) => {
        const stmt = sqlite.prepare(source);
        // A statement with no columns is a write; it must run exactly once.
        if (stmt.columns().length === 0) {
          const { changes, lastInsertRowid } = stmt.run(...params);
          return { rows: [], changes, lastInsertRowid };
        }
        return { rows: stmt.all(...params), changes: 0, lastInsertRowid: 0 };
      };
      return {
        executeSync(params: SQLInputValue[]) {
          const { rows, changes, lastInsertRowid } = run(params);
          return {
            changes: Number(changes),
            lastInsertRowId: Number(lastInsertRowid),
            getAllSync: () => rows,
            getFirstSync: () => rows[0] ?? null,
          };
        },
        executeForRawResultSync(params: SQLInputValue[]) {
          const stmt = sqlite.prepare(source);
          stmt.setReturnArrays(true);
          const rows = stmt.all(...params);
          return { getAllSync: () => rows };
        },
      };
    },
  };
}

export async function createTestDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  const client = fakeExpoClient(sqlite) as unknown as Parameters<
    typeof drizzle
  >[0];
  const db = drizzle(client, { schema });
  await migrate(db, migrations);
  return { db, sqlite };
}
