import type { Dua } from "@/db/schema";

/** How often each dua was read today, by its id. */
export type Progress = ReadonlyMap<string, number>;

/** The next dua still to read today: later in the list first, then any that were skipped. */
export const nextUnfinished = (
  duas: Pick<Dua, "id" | "repeat">[],
  progress: Progress,
  currentId?: string,
) => {
  const start = duas.findIndex((dua) => dua.id === currentId) + 1;
  return [...duas.slice(start), ...duas.slice(0, start)].find(
    (dua) => dua.id !== currentId && (progress.get(dua.id) ?? 0) < dua.repeat,
  );
};
