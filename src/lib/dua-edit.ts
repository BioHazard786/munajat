import type { Dua, DuaEdit } from "@/db/schema";

const EDITABLE = [
  "title",
  "arabic",
  "category",
  "tags",
  "translation",
  "notes",
  "source",
  "repeat",
] as const satisfies (keyof DuaEdit)[];

/** The part of an edit that would really change the dua. Undefined if nothing would. */
export const realChanges = (dua: Dua, edit: DuaEdit | null | undefined): DuaEdit | undefined => {
  const changes = EDITABLE.filter(
    (field) =>
      edit?.[field] !== undefined && JSON.stringify(edit[field]) !== JSON.stringify(dua[field]),
  ).map((field) => [field, edit?.[field]]);
  return changes.length > 0 ? Object.fromEntries(changes) : undefined;
};
