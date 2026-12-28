export interface Reference {
  /** Only for a link that had no text of its own, which is then named after its site. */
  bare?: boolean;
  text: string;
  url?: string;
}

/** What people and agents put between references and links. */
const trim = (text: string) => text.replaceAll(/^[\s\-–—:;,.|·•)]+|[\s\-–—:;,|·•(]+$/gu, "");

/** Turns "Quran 28:24 — https://…; Muslim 2697 — https://…" into references, each with its link. */
export const parseSource = (source: string) => {
  const references: Reference[] = [];
  for (const part of source.split(/(https?:\/\/\S+)/u)) {
    // Punctuation after a link isn't part of it. A closing bracket is, if the link also opens one.
    const url = part.replace(part.includes("(") ? /[;,.]+$/u : /[;,.)]+$/u, "");
    if (!/^https?:/u.test(part) || !URL.canParse(url)) {
      references.push(
        ...part
          .split(/[;\n]/u)
          .map((text) => ({ text: trim(text) }))
          .filter(({ text }) => text),
      );
      continue;
    }
    const last = references.at(-1);
    if (last && !last.url) {
      last.url = url;
    } else {
      references.push({ bare: true, text: new URL(url).hostname.replace(/^www\./u, ""), url });
    }
  }
  return references;
};
