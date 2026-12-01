import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";

import * as schema from "./schema";

// enableChangeListener lets useLiveQuery refresh the screen.
const sqlite = openDatabaseSync("reshit.db", { enableChangeListener: true });
sqlite.execSync("PRAGMA foreign_keys = ON");

// Transactions must use a synchronous callback. An async one commits too early.
export const db = drizzle(sqlite, { schema });
