import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/** Changes to a dua. Fields that stay the same are left out. */
export interface DuaEdit {
  arabic?: string;
  category?: string;
  notes?: string;
  repeat?: number;
  source?: string;
  tags?: string[];
  title?: string;
  translation?: string;
}

export const duas = sqliteTable("duas", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  arabic: text("arabic").notNull(),
  translation: text("translation").notNull(),
  source: text("source").notNull(),
  notes: text("notes").notNull(),
  category: text("category").notNull(),
  /** Topics such as "forgiveness". A dua has one category but any number of these. */
  tags: text("tags", { mode: "json" }).$type<string[]>().notNull().default([]),
  /** How many times it is read in one sitting. */
  repeat: integer("repeat").notNull().default(1),
  /** Added by an agent, and the owner hasn't checked it yet. */
  needsCheck: integer("needs_check", { mode: "boolean" }).notNull().default(false),
  /** An agent's changes, waiting for the owner's approval. Only the owner may see them. */
  pendingEdit: text("pending_edit", { mode: "json" }).$type<DuaEdit>(),
  /** Unix milliseconds, so rows are stored in IndexedDB exactly as they arrive. */
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export type Dua = typeof duas.$inferSelect;

/**
 * The owner's stars. Unstarred rows stay, so other devices learn about the change.
 * No foreign key: a device may still send a star for a dua that was deleted meanwhile.
 */
export const favorites = sqliteTable("favorites", {
  id: text("id").primaryKey(),
  starred: integer("starred", { mode: "boolean" }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export type Favorite = typeof favorites.$inferSelect;

/** The duas the owner is learning, shown on top. Same shape as favorites, so both sync alike. */
export const pins = sqliteTable("pins", {
  id: text("id").primaryKey(),
  starred: integer("starred", { mode: "boolean" }).notNull(),
  updatedAt: integer("updated_at").notNull(),
});
