import { createServerFn } from "@tanstack/react-start";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { duas, favorites } from "@/db/schema";

import { requireOwner } from "./owner";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const required = (max: number, message: string) => text(max).min(1, message);

export const duaInput = z.object({
  id: z.uuid(),
  title: required(200, "Add a title"),
  arabic: required(10_000, "Add the Arabic text"),
  category: required(60, "Add a category"),
  translation: text(10_000),
  notes: text(5000),
  source: text(300),
  repeat: z.coerce
    .number("Use a whole number")
    .int("Use a whole number")
    .min(1, "Use 1 or more")
    .max(1000, "Use 1000 or less")
    .default(1),
});

export const listDuas = createServerFn({ method: "GET" }).handler(() => db.select().from(duas));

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

/** Takes one device's stars, keeps the latest change to each, and returns the merged list. */
export const mergeFavorites = createServerFn({ method: "POST" })
  .validator(
    z.array(z.object({ id: z.uuid(), starred: z.boolean(), updatedAt: z.int().min(0) })).max(5000),
  )
  .handler(async ({ data }) => {
    await requireOwner();
    const now = Date.now();
    const [first, ...rest] = data.map((row) =>
      db
        .insert(favorites)
        // A device whose clock runs ahead must not win every later change.
        .values({ ...row, updatedAt: Math.min(row.updatedAt, now) })
        .onConflictDoUpdate({
          set: { starred: sql`excluded.starred`, updatedAt: sql`excluded.updated_at` },
          setWhere: sql`excluded.updated_at > ${favorites.updatedAt}`,
          target: favorites.id,
        }),
    );
    if (first) {
      await db.batch([first, ...rest]);
    }
    return db.select().from(favorites);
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

export const deleteDua = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.uuid() }))
  .handler(async ({ data }) => {
    await requireOwner();
    await db.delete(duas).where(eq(duas.id, data.id));
  });
