import { expect, it } from "bun:test";

import { wrapText } from "./wrap-text";

const wrap = (text: string, width: number) => wrapText(text, width, (part) => part.length);

it("breaks between words and keeps the writer's line breaks", () => {
  expect(wrap("one two three", 7)).toEqual(["one two", "three"]);
  expect(wrap("one\n\ntwo", 7)).toEqual(["one", "two"]);
  expect(wrap("", 7)).toEqual([]);
});

it("splits a word that is too long without losing letters", () => {
  expect(wrap("a abcdefgh b", 3)).toEqual(["a", "abc", "def", "gh", "b"]);
});

it("never parts an Arabic letter from its marks", () => {
  const word = "اللَّهُمَّ";
  const lines = wrap(word, 3);
  expect(lines.join("")).toBe(word);
  expect(lines.some((line) => /^\p{M}/u.test(line))).toBe(false);
});
