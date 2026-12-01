import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";

import * as schema from "./schema";

// enableChangeListener lets useLiveQuery refresh the screen.
// TEMPORARY name (Task 4): Task 5 switches to the real database file.
const sqlite = openDatabaseSync("probe.db", { enableChangeListener: true });
sqlite.execSync("PRAGMA foreign_keys = ON");

// Transactions must use a synchronous callback. An async one commits too early.
export const db = drizzle(sqlite, { schema });
