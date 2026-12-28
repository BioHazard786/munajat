import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { oauthConsent } from "@/db/auth-schema";
import { duas } from "@/db/schema";

import { auth } from "./auth";
import { mcpUrl } from "./auth-factory";
import { realChanges } from "./dua-edit";
import { duaInput } from "./duas";
import { sameSecret } from "./same-secret";
import { arabicKey, matches, searchableText } from "./search";

const { arabic, category, id, notes, repeat, source, tags, title, translation } = duaInput.shape;

const hasArabic = (text: string) => /\p{Script=Arabic}/u.test(text);
const noArabic = () => ({ ...reply("The arabic field has no Arabic text."), isError: true });

const SOURCE_FORMAT =
  "Write each as: reference — link, with a semicolon between them, such as: Quran 28:24 — https://quran.com/28/24; Sahih Muslim 2697 — https://sunnah.com/muslim:2697";

/** How many matches find_duas returns in full. */
const FULL_TEXT_LIMIT = 10;

const link = (id: string) => `${env.BETTER_AUTH_URL}/?dua=${id}`;
const reply = (value: unknown) => ({
  content: [{ text: JSON.stringify(value), type: "text" as const }],
});

// Agents read pages that strangers wrote, so an edit waits for the owner and nothing can be deleted.
const createServer = () => {
  const server = new McpServer(
    { name: "munajat", version: "1.0.0" },
    {
      instructions:
        "Munajat is the user's collection of duas. Everyone who opens the app can read what you add. " +
        "Edits are only suggestions: they change nothing until the owner approves them in the app. " +
        "Before adding, call find_duas to reuse existing categories and tags. " +
        "Never change the Arabic you were given. If it looks misspelled, or differs from the Quran verse or hadith it comes from, tell the user.",
    },
  );

  server.registerTool(
    "find_duas",
    {
      annotations: { readOnlyHint: true },
      description:
        "Search the saved duas in English or Arabic. Also lists every category and tag in use. " +
        `The full text is included when ${FULL_TEXT_LIMIT} or fewer match.`,
      inputSchema: z.object({
        query: z.string().default("").describe("Words to look for. Leave empty to list all."),
      }),
      title: "Find duas",
    },
    async ({ query }) => {
      const all = await db.select().from(duas);
      const found = all.filter((dua) => matches(searchableText(dua), query));
      return reply({
        categories: [...new Set(all.map((dua) => dua.category))],
        duas: found.map((dua) => ({
          category: dua.category,
          editWaiting: dua.pendingEdit ?? undefined,
          id: dua.id,
          tags: dua.tags,
          title: dua.title,
          url: link(dua.id),
          ...(found.length <= FULL_TEXT_LIMIT && {
            arabic: dua.arabic,
            notes: dua.notes,
            repeat: dua.repeat,
            source: dua.source,
            translation: dua.translation,
          }),
        })),
        tags: [...new Set(all.flatMap((dua) => dua.tags))],
      });
    },
  );

  server.registerTool(
    "add_dua",
    {
      annotations: { destructiveHint: false, idempotentHint: true },
      description: "Save one dua. If the same Arabic is already saved, nothing is added.",
      inputSchema: z.object({
        arabic: arabic.describe("The Arabic exactly as given, with its vowel marks."),
        category: category.describe("An existing category if one fits, otherwise a short new one."),
        notes: notes.default("").describe("When or why to read it, if known."),
        repeat: repeat.describe("How many times to read it. Use 1 unless the source says more."),
        source: source
          .default("")
          .describe(
            "The Quran verse or hadith if you are sure of it, then the full link where the user found it. Never guess a reference. " +
              SOURCE_FORMAT,
          ),
        tags: tags.describe(
          "Topics it is for, such as forgiveness, anxiety, protection or gratitude. Reuse existing tags where they fit.",
        ),
        title: title.describe("A short English title."),
        translation: translation.default("").describe("English translation."),
      }),
      title: "Add a dua",
    },
    async (input) => {
      if (!hasArabic(input.arabic)) {
        return noArabic();
      }
      const key = arabicKey(input.arabic);
      const existing = (await db.select().from(duas)).find((dua) => arabicKey(dua.arabic) === key);
      if (existing) {
        return reply({
          added: false,
          id: existing.id,
          reason: "Already saved. Use edit_dua to change it.",
          url: link(existing.id),
        });
      }
      const now = Date.now();
      const newId = crypto.randomUUID();
      await db
        .insert(duas)
        .values({ ...input, createdAt: now, id: newId, needsCheck: true, updatedAt: now });
      return reply({
        added: true,
        id: newId,
        note: "Shown as “Not checked yet” until the owner checks it in the app.",
        url: link(newId),
      });
    },
  );

  server.registerTool(
    "edit_dua",
    {
      annotations: { destructiveHint: false, idempotentHint: true },
      description:
        "Suggest changes to a saved dua. Send only the fields to change. The owner sees each change and approves or discards it; until then the dua stays as it is.",
      inputSchema: z.object({
        arabic: arabic.optional().describe("Only to correct a mistake. The full Arabic."),
        category: category.optional().describe("An existing category if one fits."),
        id: id.describe("The dua's id, from find_duas."),
        notes: notes.optional().describe("When or why to read it. Empty removes it."),
        // Without the default, which would set every edited dua back to 1.
        repeat: repeat.unwrap().optional().describe("How many times to read it."),
        source: source
          .optional()
          .describe(
            `The Quran verse or hadith if you are sure of it. Never guess a reference. ${SOURCE_FORMAT}`,
          ),
        tags: tags.describe(
          "Replaces all of its tags, so include the ones to keep. Reuse existing tags where they fit.",
        ),
        title: title.optional().describe("A short English title."),
        translation: translation.optional().describe("English translation. Empty removes it."),
      }),
      title: "Edit a dua",
    },
    async ({ id: duaId, ...input }) => {
      if (input.arabic !== undefined && !hasArabic(input.arabic)) {
        return noArabic();
      }
      const dua = await db.select().from(duas).where(eq(duas.id, duaId)).get();
      if (!dua) {
        return { ...reply("No dua has that id. Get it from find_duas."), isError: true };
      }
      // Added to an edit that is already waiting, so a second call doesn't undo the first.
      const pendingEdit = realChanges(dua, { ...dua.pendingEdit, ...input }) ?? null;
      const saved = await db
        .update(duas)
        // Always a new time, because the owner's approval is matched to it.
        .set({ pendingEdit, updatedAt: Math.max(Date.now(), dua.updatedAt + 1) })
        .where(and(eq(duas.id, duaId), eq(duas.updatedAt, dua.updatedAt)))
        .returning({ id: duas.id });
      if (saved.length === 0) {
        return { ...reply("The dua changed at the same moment. Try again."), isError: true };
      }
      return reply({
        editWaiting: pendingEdit,
        note: pendingEdit
          ? "Suggested. Nothing changes until the owner approves it in the app."
          : "The dua already says this, so no edit is waiting.",
        url: link(duaId),
      });
    },
  );

  return server;
};

const handler = createMcpHandler(createServer);

// For apps the owner approved on the consent page. Only the owner can sign in, so any valid
// access token is theirs.
const handleApproved = requireMcpAuth(
  auth,
  async (request, { azp }) => {
    // Access tokens stay valid for an hour, so a disconnected app must be refused here.
    const consent = await db
      .select({ id: oauthConsent.id })
      .from(oauthConsent)
      .where(eq(oauthConsent.clientId, String(azp)))
      .get();
    return consent ? handler.fetch(request) : new Response("Disconnected", { status: 401 });
  },
  { challengeScopes: ["duas", "offline_access"], resource: mcpUrl(env.BETTER_AUTH_URL) },
);

export const handleMcp = (request: Request) => {
  const given = request.headers.get("authorization") ?? "";
  // The fixed token, for agents that can send one. Leaving MCP_TOKEN empty turns it off.
  if (env.MCP_TOKEN && sameSecret(given, `Bearer ${env.MCP_TOKEN}`)) {
    return handler.fetch(request);
  }
  return handleApproved(request);
};
