import { createServerFn } from "@tanstack/react-start";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { duas, favorites, pins } from "@/db/schema";

import { getOwner, requireOwner } from "./owner";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (max: number, message: string) => text(max).min(1, message);

/** Lowercase and without commas, so the same topic is always the same tag. */
const tag = text(40)
  .toLowerCase()
  .min(1)
  .regex(/^[^,]*$/u, "Leave out commas");

export const duaInput = z.object({
  id: z.uuid(),
  title: required(200, "Add a title"),
  arabic: required(10_000, "Add the Arabic text"),
  category: required(60, "Add a category"),
  translation: text(10_000),
  notes: text(5000),
  source: text(300),
  /** Optional, so an older copy of the app that doesn't send tags can't erase them. */
  tags: z
    .array(tag)
    .max(10, "Use 10 tags or fewer")
    .overwrite((tags) => [...new Set(tags)])
    .optional(),
  repeat: z.coerce
    .number("Use a whole number")
    .int("Use a whole number")
    .min(1, "Use 1 or more")
    .max(1000, "Use 1000 or less")
    .default(1),
});

export const listDuas = createServerFn({ method: "GET" }).handler(async () => {
  const rows = await db.select().from(duas);
  // Everyone can call this, but nobody else may see text the owner hasn't approved.
  return rows.some((dua) => dua.pendingEdit) && !(await getOwner())
    ? rows.map((dua) => ({ ...dua, pendingEdit: null }))
    : rows;
});

/** The browser picks the id, so retrying a save that timed out can't create a duplicate. */
export const saveDua = createServerFn({ method: "POST" })
  .validator(duaInput)
  .handler(async ({ data }) => {
    await requireOwner();
    const now = Date.now();
    return db
      .insert(duas)
      .values({ ...data, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ set: { ...data, updatedAt: now }, target: duas.id })
      .returning()
      .get();
  });

const MARKS = { favorites, pins };

/** Takes one device's stars or pins, keeps the latest change to each, and returns the merged list. */
export const mergeMarks = createServerFn({ method: "POST" })
  .validator(
    z.object({
      mark: z.enum(["favorites", "pins"]),
      rows: z
        .array(z.object({ id: z.uuid(), starred: z.boolean(), updatedAt: z.int().min(0) }))
        .max(5000),
    }),
  )
  .handler(async ({ data }) => {
    await requireOwner();
    const now = Date.now();
    const table = MARKS[data.mark];
    const [first, ...rest] = data.rows.map((row) =>
      db
        .insert(table)
        // A device whose clock runs ahead must not win every later change.
        .values({ ...row, updatedAt: Math.min(row.updatedAt, now) })
        .onConflictDoUpdate({
          set: { starred: sql`excluded.starred`, updatedAt: sql`excluded.updated_at` },
          setWhere: sql`excluded.updated_at > ${table.updatedAt}`,
          target: table.id,
        }),
    );
    if (first) {
      await db.batch([first, ...rest]);
    }
    return db.select().from(table);
  });

/** The owner has compared an agent's dua with its source. */
export const markChecked = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    await requireOwner();
    const [row] = await db
      .update(duas)
      .set({ needsCheck: false })
      .where(eq(duas.id, data.id))
      .returning();
    if (!row) {
      throw new Error("That dua was deleted.");
    }
    return row;
  });

/** Applies or drops an agent's edit. */
export const reviewEdit = createServerFn({ method: "POST" })
  .validator(z.object({ approve: z.boolean(), id: z.uuid(), updatedAt: z.int() }))
  .handler(async ({ data }) => {
    await requireOwner();
    // An agent may have changed the edit since the owner opened it, so match what they saw.
    const seen = and(eq(duas.id, data.id), eq(duas.updatedAt, data.updatedAt));
    const dua = await db.select().from(duas).where(seen).get();
    const [row] = dua
      ? await db
          .update(duas)
          .set({
            ...(data.approve ? dua.pendingEdit : undefined),
            pendingEdit: null,
            updatedAt: Math.max(Date.now(), dua.updatedAt + 1),
          })
          .where(seen)
          .returning()
      : [];
    if (!row) {
      throw new Error("This dua changed meanwhile. Look at it again.");
    }
    return row;
  });

export const deleteDua = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    await requireOwner();
    await db.delete(duas).where(eq(duas.id, data.id));
  });
