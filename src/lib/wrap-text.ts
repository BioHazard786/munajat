/** Splits text into lines that fit. Keeps the writer's own line breaks, and never drops a letter. */
export const wrapText = (text: string, width: number, measure: (text: string) => number) =>
  text.split("\n").flatMap((paragraph) => {
    const lines: string[] = [];
    let line = "";
    for (const word of paragraph.split(/\s+/u).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (measure(longer) <= width) {
        line = longer;
        continue;
      }
      if (line) {
        lines.push(line);
      }
      line = "";
      // A word wider than the whole line is split between letters, keeping marks on their letter.
      for (const { segment } of new Intl.Segmenter().segment(word)) {
        if (line && measure(line + segment) > width) {
          lines.push(line);
          line = "";
        }
        line += segment;
      }
    }
    return line ? [...lines, line] : lines;
  });
