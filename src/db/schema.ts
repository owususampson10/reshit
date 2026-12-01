import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// TEMPORARY (Task 4): proves the database works. Task 5 replaces this file
// and its migration with the real schema.
export const probe = sqliteTable("probe", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  note: text("note").notNull(),
});

export const probeChild = sqliteTable("probe_child", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  probeId: integer("probe_id")
    .notNull()
    .references(() => probe.id),
});
