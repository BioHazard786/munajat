import sky from "@/assets/sky.png";
import type { Dua } from "@/db/schema";

import { parseSource } from "./source";
import { wrapText } from "./wrap-text";

const WIDTH = 1080;
/** 4:5, the tallest shape Instagram shows whole in every feed. */
const HEIGHT = 1350;
const MARGIN = 64;
const BAR = 72;
const PADDING = 56;
const FOOTER = 88;
const TEXT_WIDTH = WIDTH - 2 * (MARGIN + PADDING);
/** Tried from large to small. A dua too long for the last one makes the image taller instead. */
const LARGEST = 1.3;
const SMALLER = [1.15, 1, 0.9, 0.8, 0.7, 0.6];

const INK = "#140206";
const TEXT = "#28292a";
const MUTED = "#57524a";
const PINK = "#ff6183";

const HEADING = '"Instrument Serif"';
const SANS = '"Geist Variable"';
const PIXEL = '"Geist Pixel Square"';
const QURAN = '"IndoPak Nastaleeq"';

interface Block {
  color: string;
  family: string;
  /** Space above, in pixels at scale 1. */
  gap: number;
  leading: number;
  rtl?: boolean;
  size: number;
  /** Tags: each word of the text gets its own border. */
  tags?: boolean;
  text: string;
}

/** Space inside and between tags, as a part of their text size. */
const TAG_PADDING = 0.5;
const TAG_GAP = 0.6;
/** Keeps a tag of several words together when lines are split at spaces. */
const TAG_SPACE = "\uE000";
const tagsOf = (line: string) => line.split(" ").map((tag) => tag.replaceAll(TAG_SPACE, " "));

/** Nobody can tap a link in a picture, so one without a name is shown only if there is nothing else. */
const plainSource = (source: string) => {
  const references = parseSource(source);
  const named = references.filter(({ bare }) => !bare);
  return (named.length > 0 ? named : references).map(({ text }) => text).join(" · ");
};

const blocksOf = (dua: Dua): Block[] =>
  [
    { color: TEXT, family: HEADING, gap: 0, leading: 1.1, size: 60, text: dua.title },
    { color: TEXT, family: QURAN, gap: 24, leading: 2.3, rtl: true, size: 58, text: dua.arabic },
    { color: TEXT, family: SANS, gap: 28, leading: 1.5, size: 32, text: dua.translation },
    {
      color: MUTED,
      family: PIXEL,
      gap: 32,
      leading: 1.4,
      size: 24,
      text: [plainSource(dua.source), dua.repeat > 1 && `Read ${dua.repeat} times`]
        .filter(Boolean)
        .join(" · ")
        .toUpperCase(),
    },
    {
      color: TEXT,
      family: PIXEL,
      gap: 28,
      leading: 2.3,
      size: 22,
      tags: true,
      text: dua.tags.map((tag) => tag.replaceAll(/\s+/gu, TAG_SPACE).toUpperCase()).join(" "),
    },
  ].filter(({ text }) => text);

const setFont = (ctx: CanvasRenderingContext2D, { family, rtl }: Block, size: number) => {
  ctx.font = `${size}px ${family}, sans-serif`;
  ctx.direction = rtl ? "rtl" : "ltr";
};

/** Draws the dua as a PNG to share. Everything it needs is saved with the app, so it works offline. */
export const createDuaImage = async (dua: Dua) => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("This browser can’t create images.");
  }
  const background = new Image();
  background.src = sky;
  const blocks = blocksOf(dua);
  await Promise.all([
    background.decode(),
    // A canvas doesn't wait for fonts; it would silently draw with another one.
    document.fonts.load(`24px ${QURAN}`, dua.arabic),
    // The others also ask for files of scripts the text doesn't use, which aren't saved offline.
    Promise.allSettled([
      document.fonts.load(`24px ${PIXEL}`),
      ...blocks.map(({ family, text }) => document.fonts.load(`24px ${family}`, text)),
    ]),
  ]);

  // Places the pause marks between words where the page puts them.
  ctx.textRendering = "geometricPrecision";
  const tagWidth = (tag: string, size: number) =>
    ctx.measureText(tag).width + 2 * TAG_PADDING * size;
  const lineWidth = (text: string, { tags }: Block, size: number) => {
    if (!tags) {
      return ctx.measureText(text).width;
    }
    const words = tagsOf(text);
    return words.reduce(
      (total, tag) => total + tagWidth(tag, size),
      (words.length - 1) * TAG_GAP * size,
    );
  };
  const layOut = (scale: number) => {
    let height = 0;
    const lines = blocks.flatMap((block, index) => {
      const size = block.size * scale;
      setFont(ctx, block, size);
      height += index === 0 ? 0 : block.gap * scale;
      return wrapText(block.text, TEXT_WIDTH, (text) => lineWidth(text, block, size)).map(
        (text) => {
          const lineHeight = size * block.leading;
          const middle = height + lineHeight / 2;
          height += lineHeight;
          return { block, middle, size, text };
        },
      );
    });
    return { height, lines };
  };
  const available = HEIGHT - 2 * MARGIN - BAR - FOOTER - 2 * PADDING;
  let layout = layOut(LARGEST);
  for (const scale of SMALLER) {
    if (layout.height <= available) {
      break;
    }
    layout = layOut(scale);
  }

  const extra = Math.max(0, Math.ceil(layout.height - available));
  const height = HEIGHT + extra;
  // Setting the size also clears every other setting.
  canvas.width = WIDTH;
  canvas.height = height;

  ctx.imageSmoothingEnabled = false;
  const cover = Math.max(WIDTH / background.width, height / background.height);
  ctx.drawImage(
    background,
    (WIDTH - background.width * cover) / 2,
    height - background.height * cover,
    background.width * cover,
    background.height * cover,
  );

  const cardWidth = WIDTH - 2 * MARGIN;
  const cardHeight = height - 2 * MARGIN;
  ctx.fillStyle = INK;
  ctx.fillRect(MARGIN + 14, MARGIN + 14, cardWidth, cardHeight);
  ctx.fillRect(MARGIN - 3, MARGIN - 3, cardWidth + 6, cardHeight + 6);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(MARGIN, MARGIN, cardWidth, cardHeight);

  // The title bar: a square, the category, then stripes.
  ctx.fillStyle = INK;
  ctx.fillRect(MARGIN, MARGIN + BAR, cardWidth, 3);
  ctx.fillStyle = PINK;
  ctx.fillRect(MARGIN + 24, MARGIN + BAR / 2 - 10, 20, 20);
  ctx.textBaseline = "middle";
  ctx.font = `24px ${PIXEL}, sans-serif`;
  ctx.fillStyle = TEXT;
  const label = dua.category.toUpperCase();
  ctx.fillText(label, MARGIN + 64, MARGIN + BAR / 2, cardWidth - 160);
  const stripes = MARGIN + 64 + Math.min(ctx.measureText(label).width, cardWidth - 160) + 24;
  ctx.fillStyle = INK;
  for (let y = -10; y <= 10; y += 5) {
    ctx.fillRect(stripes, MARGIN + BAR / 2 + y, WIDTH - MARGIN - 24 - stripes, 2);
  }

  const top = MARGIN + BAR + PADDING + Math.max(0, available - layout.height) / 2;
  ctx.textAlign = "center";
  ctx.textRendering = "geometricPrecision";
  for (const { block, middle, size, text } of layout.lines) {
    setFont(ctx, block, size);
    ctx.fillStyle = block.color;
    if (!block.tags) {
      ctx.fillText(text, WIDTH / 2, top + middle);
      continue;
    }
    let left = (WIDTH - lineWidth(text, block, size)) / 2;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (const tag of tagsOf(text)) {
      const width = tagWidth(tag, size);
      ctx.strokeRect(left, top + middle - size * 0.9, width, size * 1.8);
      ctx.fillText(tag, left + width / 2, top + middle);
      left += width + TAG_GAP * size;
    }
  }

  const footer = height - MARGIN - FOOTER;
  ctx.direction = "ltr";
  ctx.fillStyle = INK;
  ctx.fillRect(MARGIN, footer, cardWidth, 3);
  ctx.fillStyle = MUTED;
  ctx.font = `24px ${PIXEL}, sans-serif`;
  ctx.textAlign = "left";
  ctx.fillText(location.host.toUpperCase(), MARGIN + 24, footer + FOOTER / 2);
  if (dua.needsCheck) {
    ctx.textAlign = "right";
    ctx.fillText("NOT CHECKED YET", WIDTH - MARGIN - 24, footer + FOOTER / 2);
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
  // Browsers limit how large a picture can be.
  if (!blob) {
    throw new Error("This dua is too long for one image.");
  }
  const name = dua.title.replaceAll(/[^\p{L}\p{N}]+/gu, "-").replaceAll(/^-|-$/gu, "");
  return new File([blob], `${name || "dua"}.png`, { type: "image/png" });
};
