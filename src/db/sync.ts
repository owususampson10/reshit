import { integer, text } from "drizzle-orm/sqlite-core";

/** Columns every record carries, so cloud sync can be added without a rewrite. */
export const syncCols = () => ({
  id: text("id").primaryKey(),
  /** Local guest id now, account id later. */
  ownerId: text("owner_id").notNull(),
  /** Timestamps are UTC ISO strings. */
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  revision: integer("revision").notNull().default(1),
  deletedAt: text("deleted_at"),
});
