import type { Dua } from "@/db/schema";

export const SORTS = ["newest", "oldest", "title"] as const;
export type Sort = (typeof SORTS)[number];

/** Lets typed text match however it was written: harakat, tatweel and letter variants are ignored. */
export const normalize = (text: string) =>
  text
    .normalize("NFKD")
    .replaceAll(/[\p{M}\u0640]/gu, "")
    .replaceAll("ٱ", "ا")
    .replaceAll(/[ىی]/gu, "ي")
    .replaceAll("ک", "ك")
    .replaceAll(/[ةہۃھە]/gu, "ه")
    .toLowerCase();

/** Letters only, so the same dua matches however it was typed. */
export const arabicKey = (arabic: string) => normalize(arabic).replaceAll(/\P{L}/gu, "");

/** Every word must appear somewhere in the text. */
export const matches = (text: string, query: string) => {
  const haystack = normalize(text);
  return normalize(query)
    .split(/\s+/u)
    .every((word) => haystack.includes(word));
};

export const searchableText = (dua: Dua) =>
  [dua.title, dua.arabic, dua.translation, dua.source, dua.notes, dua.category, ...dua.tags].join(
    "\n",
  );

const compare: Record<Sort, (a: Dua, b: Dua) => number> = {
  newest: (a, b) => b.createdAt - a.createdAt,
  oldest: (a, b) => a.createdAt - b.createdAt,
  title: (a, b) => a.title.localeCompare(b.title),
};

export const filterDuas = (
  duas: Dua[],
  { category, q, sort, tag }: { category: string; q: string; sort: Sort; tag: string },
) =>
  duas
    .filter(
      (dua) =>
        (!category || dua.category === category) &&
        (!tag || dua.tags.includes(tag)) &&
        matches(searchableText(dua), q),
    )
    .toSorted(compare[sort]);
