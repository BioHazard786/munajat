import { Dexie, type EntityTable } from "dexie";

import type { Dua, Favorite } from "@/db/schema";

import { listDuas, mergeMarks } from "./duas";

/** The copy of the duas on this device. The UI reads only from here, so it works offline. */
export const localDb = new Dexie("munajat") as Dexie & {
  duas: EntityTable<Dua, "id">;
  /** Kept apart from `duas`, which every sync clears. */
  favorites: EntityTable<Favorite, "id">;
  pins: EntityTable<Favorite, "id">;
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

localDb
  .version(5)
  .stores({})
  // Duas saved before tags existed, until the next sync replaces them.
  .upgrade((tx) => tx.table("duas").toCollection().modify({ tags: [] }));

localDb.version(6).stores({ pins: "id" });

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

export type Mark = "favorites" | "pins";

export const markedIds = (mark: Mark) => localDb[mark].filter((row) => row.starred).primaryKeys();

export const toggleMark = (mark: Mark, id: string) =>
  localDb.transaction("rw", localDb[mark], async () => {
    const current = await localDb[mark].get(id);
    await localDb[mark].put({
      id,
      starred: !current?.starred,
      // Always later than the change it replaces, even if this device's clock is behind.
      updatedAt: Math.max(Date.now(), (current?.updatedAt ?? 0) + 1),
    });
  });

/** Owner only. A failure loses nothing: every sync sends all of this device's marks again. */
export const syncMarks = async (mark: Mark) => {
  const sent = await localDb[mark].toArray();
  const merged = await mergeMarks({ data: { mark, rows: sent } });
  const sentAt = new Map(sent.map((row) => [row.id, row.updatedAt]));
  await localDb.transaction("rw", localDb[mark], async () => {
    for (const row of merged) {
      const current = await localDb[mark].get(row.id);
      // Skip one that was changed here while the request was in flight.
      if (current?.updatedAt === sentAt.get(row.id)) {
        await localDb[mark].put(row);
      }
    }
  });
};
