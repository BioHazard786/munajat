import { Dexie, type EntityTable } from "dexie";

import type { Dua, Favorite } from "@/db/schema";

import { listDuas, mergeFavorites } from "./duas";

/** The copy of the duas on this device. The UI reads only from here, so it works offline. */
export const localDb = new Dexie("munajat") as Dexie & {
  duas: EntityTable<Dua, "id">;
  /** Kept apart from `duas`, which every sync clears. */
  favorites: EntityTable<Favorite, "id">;
  /** How often each dua was read in a routine. A row from another day counts as nothing. */
  progress: EntityTable<{ count: number; date: string; id: string }, "id">;
};

localDb
  .version(3)
  .stores({ duas: "id", favorites: "id" })
  // Version 2 stored only the ids of starred duas.
  .upgrade((tx) =>
    tx.table("favorites").toCollection().modify({ starred: true, updatedAt: Date.now() }),
  );

localDb.version(4).stores({ progress: "id" });

/** The day where the reader is, so a routine starts fresh at their midnight. */
const today = () => new Date().toDateString();

export const progressToday = async () => {
  const date = today();
  const rows = await localDb.progress.filter((row) => row.date === date).toArray();
  return new Map(rows.map((row) => [row.id, row.count]));
};

export const saveProgress = (id: string, count: number) =>
  localDb.progress.put({ count, date: today(), id });

let writes = 0;

/** Replaces the local copy with the server's. If the request fails, the local copy stays as it was. */
export const syncDuas = async () => {
  const before = writes;
  const rows = await listDuas();
  // An edit landed while this list was in flight, so the list may predate it.
  if (writes !== before) {
    return;
  }
  await localDb.transaction("rw", localDb.duas, async () => {
    await localDb.duas.clear();
    await localDb.duas.bulkPut(rows);
  });
};

export const putLocal = async (...duas: Dua[]) => {
  writes += 1;
  await localDb.duas.bulkPut(duas);
};

export const deleteLocal = async (id: string) => {
  writes += 1;
  await localDb.duas.delete(id);
};

export const toggleFavorite = (id: string) =>
  localDb.transaction("rw", localDb.favorites, async () => {
    const current = await localDb.favorites.get(id);
    await localDb.favorites.put({
      id,
      starred: !current?.starred,
      // Always later than the change it replaces, even if this device's clock is behind.
      updatedAt: Math.max(Date.now(), (current?.updatedAt ?? 0) + 1),
    });
  });

/** Owner only. A failure loses nothing: every sync sends all of this device's stars again. */
export const syncFavorites = async () => {
  const sent = await localDb.favorites.toArray();
  const merged = await mergeFavorites({ data: sent });
  const sentAt = new Map(sent.map((row) => [row.id, row.updatedAt]));
  await localDb.transaction("rw", localDb.favorites, async () => {
    for (const row of merged) {
      const current = await localDb.favorites.get(row.id);
      // Skip a star that was changed here while the request was in flight.
      if (current?.updatedAt === sentAt.get(row.id)) {
        await localDb.favorites.put(row);
      }
    }
  });
};
