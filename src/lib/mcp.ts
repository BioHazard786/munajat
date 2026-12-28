import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { oauthConsent } from "@/db/auth-schema";
import { duas } from "@/db/schema";

import { auth } from "./auth";
import { mcpUrl } from "./auth-factory";
import { duaInput } from "./duas";
import { sameSecret } from "./same-secret";
import { arabicKey, matches, searchableText } from "./search";

const { arabic, category, notes, repeat, source, title, translation } = duaInput.shape;

const link = (id: string) => `${env.BETTER_AUTH_URL}/?dua=${id}`;
const reply = (value: unknown) => ({
  content: [{ text: JSON.stringify(value), type: "text" as const }],
});

// Agents read pages that strangers wrote, so there is no tool to edit or delete.
const createServer = () => {
  const server = new McpServer(
    { name: "munajat", version: "1.0.0" },
    {
      instructions:
        "Munajat is the user's collection of duas. Everyone who opens the app can read what you add. " +
        "Before adding, call find_duas to reuse an existing category. " +
        "Never change the Arabic you were given. If it looks misspelled, or differs from the Quran verse or hadith it comes from, tell the user.",
    },
  );

  server.registerTool(
    "find_duas",
    {
      annotations: { readOnlyHint: true },
      description: "Search the saved duas in English or Arabic. Also lists every category in use.",
      inputSchema: z.object({
        query: z.string().default("").describe("Words to look for. Leave empty to list all."),
      }),
      title: "Find duas",
    },
    async ({ query }) => {
      const all = await db.select().from(duas);
      return reply({
        categories: [...new Set(all.map((dua) => dua.category))],
        duas: all
          .filter((dua) => matches(searchableText(dua), query))
          .map((dua) => ({ category: dua.category, title: dua.title, url: link(dua.id) })),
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
            "The Quran verse or hadith if you are sure of it, then the full link where the user found it. Never guess a reference.",
          ),
        title: title.describe("A short English title."),
        translation: translation.default("").describe("English translation."),
      }),
      title: "Add a dua",
    },
    async (input) => {
      if (!/\p{Script=Arabic}/u.test(input.arabic)) {
        return { ...reply("The arabic field has no Arabic text."), isError: true };
      }
      const key = arabicKey(input.arabic);
      const existing = (await db.select().from(duas)).find((dua) => arabicKey(dua.arabic) === key);
      if (existing) {
        return reply({ added: false, reason: "Already saved", url: link(existing.id) });
      }
      const now = Date.now();
      const id = crypto.randomUUID();
      await db
        .insert(duas)
        .values({ ...input, createdAt: now, id, needsCheck: true, updatedAt: now });
      return reply({
        added: true,
        note: "Shown as “Not checked yet” until the owner checks it in the app.",
        url: link(id),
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
