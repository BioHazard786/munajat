import { expect, test } from "bun:test";

import type { Dua } from "@/db/schema";

import { realChanges } from "./dua-edit";

const dua: Dua = {
  arabic: "اللهم",
  category: "Morning",
  createdAt: 1,
  id: "1",
  needsCheck: false,
  notes: "Old note",
  pendingEdit: null,
  repeat: 1,
  source: "",
  tags: ["gratitude"],
  title: "One",
  translation: "",
  updatedAt: 1,
};

test("keeps only the fields that differ", () => {
  expect(realChanges(dua, { repeat: 3, tags: ["gratitude"], title: "One" })).toEqual({ repeat: 3 });
  expect(realChanges(dua, { tags: ["gratitude", "anxiety"] })).toEqual({
    tags: ["gratitude", "anxiety"],
  });
});

test("clearing a field is a change", () => {
  expect(realChanges(dua, { notes: "" })).toEqual({ notes: "" });
});

test("nothing to change", () => {
  expect(realChanges(dua, { title: "One" })).toBeUndefined();
  expect(realChanges(dua, null)).toBeUndefined();
  // Saved on this device before edits existed.
  expect(realChanges(dua, undefined)).toBeUndefined();
});
