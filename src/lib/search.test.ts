import { describe, expect, it } from "bun:test";

import type { Dua } from "@/db/schema";

import { arabicKey, filterDuas, matches } from "./search";

const dua = (over: Partial<Dua>): Dua => ({
  arabic: "",
  category: "Morning",
  createdAt: 1,
  id: over.title ?? "x",
  needsCheck: false,
  pendingEdit: null,
  notes: "",
  repeat: 1,
  source: "",
  tags: [],
  title: "",
  translation: "",
  updatedAt: 1,
  ...over,
});

describe("matches", () => {
  const arabic = "اللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ";

  it("ignores harakat and hamza on alef", () => {
    expect(matches(arabic, "اللهم اعني")).toBe(true);
    expect(matches(arabic, "على ذكرك")).toBe(true);
  });

  it("treats Urdu-keyboard letters as their Arabic forms", () => {
    expect(matches(arabic, "علی ذکرک")).toBe(true);
    expect(matches("رَحْمَةً", "رحمہ")).toBe(true);
    expect(matches("ٱلرَّحْمَـٰنِ", "الرحمن")).toBe(true);
  });

  it("needs every word, in any order and case", () => {
    expect(matches("Before sleeping at night", "NIGHT before")).toBe(true);
    expect(matches("Before sleeping at night", "night travel")).toBe(false);
  });

  it("matches everything when empty", () => {
    expect(matches("anything", "  ")).toBe(true);
  });
});

it("recognises the same Arabic with other marks and spacing", () => {
  expect(arabicKey("بِاسْمِكَ اللَّهُمَّ،  أَمُوتُ")).toBe(arabicKey("باسمك اللهم اموت"));
});

describe("filterDuas", () => {
  const duas = [
    dua({ createdAt: 1, title: "B" }),
    dua({ category: "Travel", createdAt: 3, title: "C" }),
    dua({ createdAt: 2, tags: ["anxiety", "travel"], title: "A" }),
  ];
  const titles = (options: Partial<Parameters<typeof filterDuas>[1]>) =>
    filterDuas(duas, { category: "", q: "", sort: "newest", tag: "", ...options }).map(
      (d) => d.title,
    );

  it("sorts", () => {
    expect(titles({})).toEqual(["C", "A", "B"]);
    expect(titles({ sort: "oldest" })).toEqual(["B", "A", "C"]);
    expect(titles({ sort: "title" })).toEqual(["A", "B", "C"]);
  });

  it("combines category and text", () => {
    expect(titles({ category: "Morning" })).toEqual(["A", "B"]);
    expect(titles({ category: "Morning", q: "a" })).toEqual(["A"]);
    expect(titles({ category: "Gone" })).toEqual([]);
  });

  it("finds a dua by any of its tags", () => {
    expect(titles({ tag: "anxiety" })).toEqual(["A"]);
    expect(titles({ tag: "travel" })).toEqual(["A"]);
    expect(titles({ category: "Travel", tag: "travel" })).toEqual([]);
    expect(titles({ q: "anxiety" })).toEqual(["A"]);
  });
});
