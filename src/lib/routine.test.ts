import { expect, it } from "bun:test";

import { nextUnfinished } from "./routine";

const duas = [
  { id: "a", repeat: 1 },
  { id: "b", repeat: 3 },
  { id: "c", repeat: 1 },
];
const next = (counts: Record<string, number>, currentId?: string) =>
  nextUnfinished(duas, new Map(Object.entries(counts)), currentId)?.id;

it("starts at the first dua that isn't finished today", () => {
  expect(next({})).toBe("a");
  expect(next({ a: 1, b: 2 })).toBe("b");
});

it("moves on, skips finished duas, then returns to skipped ones", () => {
  expect(next({}, "a")).toBe("b");
  expect(next({ a: 1, b: 3 }, "a")).toBe("c");
  expect(next({ b: 3, c: 1 }, "c")).toBe("a");
});

it("ends when only the current dua is left, or none", () => {
  expect(next({ a: 1, b: 3 }, "c")).toBeUndefined();
  expect(next({ a: 1, b: 3, c: 1 })).toBeUndefined();
});
