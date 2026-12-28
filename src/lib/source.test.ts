import { expect, test } from "bun:test";

import { parseSource } from "./source";

test("each reference gets the link after it", () => {
  expect(
    parseSource(
      "Sunan Abi Dawud 1493 — https://sunnah.com/abudawud:1493; Jami' at-Tirmidhi 3475 — https://sunnah.com/tirmidhi:3475; https://www.instagram.com/p/DhW/",
    ),
  ).toEqual([
    { text: "Sunan Abi Dawud 1493", url: "https://sunnah.com/abudawud:1493" },
    { text: "Jami' at-Tirmidhi 3475", url: "https://sunnah.com/tirmidhi:3475" },
    { bare: true, text: "instagram.com", url: "https://www.instagram.com/p/DhW/" },
  ]);
});

test("keeps brackets that belong to the text or the link", () => {
  expect(parseSource("Quran 25:74 (Surah Al-Furqan) (https://quran.com/25/74) ;")).toEqual([
    { text: "Quran 25:74 (Surah Al-Furqan)", url: "https://quran.com/25/74" },
  ]);
  expect(parseSource("https://en.wikipedia.org/wiki/Dua_(Islam)")[0]?.url).toBe(
    "https://en.wikipedia.org/wiki/Dua_(Islam)",
  );
});

test("text without a link", () => {
  expect(parseSource("Muslim 2697; Hisnul Muslim, no. 12\nhttps://a.com/1")).toEqual([
    { text: "Muslim 2697" },
    { text: "Hisnul Muslim, no. 12", url: "https://a.com/1" },
  ]);
  expect(parseSource("")).toEqual([]);
});
