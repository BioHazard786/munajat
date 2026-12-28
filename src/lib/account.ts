import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { and, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import {
  oauthAccessToken,
  oauthConsent,
  oauthRefreshToken,
  passkey,
  session,
} from "@/db/auth-schema";

import { auth } from "./auth";
import { requireOwner } from "./owner";

/** Everything that can reach the owner's account. Tokens and keys never leave the server. */
export const getAccess = createServerFn({ method: "GET" }).handler(async () => {
  const current = await requireOwner();
  const userId = current.user.id;
  const { adapter } = await auth.$context;
  const [passkeys, sessions, consents] = await Promise.all([
    db
      .select({ createdAt: passkey.createdAt, id: passkey.id, name: passkey.name })
      .from(passkey)
      .where(eq(passkey.userId, userId))
      .orderBy(desc(passkey.createdAt)),
    // Better Auth's own list refuses sessions older than a day, and these last 400.
    db
      .select({ createdAt: session.createdAt, id: session.id, userAgent: session.userAgent })
      .from(session)
      .where(and(eq(session.userId, userId), gt(session.expiresAt, new Date())))
      .orderBy(desc(session.createdAt)),
    db
      .select({ clientId: oauthConsent.clientId, createdAt: oauthConsent.createdAt })
      .from(oauthConsent)
      .where(eq(oauthConsent.userId, userId))
      .orderBy(desc(oauthConsent.createdAt)),
  ]);
  // Through the adapter, because Better Auth encodes the address list in its own way.
  const clients =
    consents.length > 0
      ? await adapter.findMany<{ clientId: string; name?: string; redirectUris: string[] }>({
          model: "oauthClient",
          where: [
            { field: "clientId", operator: "in", value: consents.map(({ clientId }) => clientId) },
          ],
        })
      : [];
  return {
    apps: consents.map(({ clientId, createdAt }) => {
      const client = clients.find((row) => row.clientId === clientId);
      return {
        clientId,
        createdAt,
        name: client?.name,
        // Apps on this computer can use an address without a host, so show all of it.
        sendsTo: [...new Set(client?.redirectUris.map((uri) => new URL(uri).host || uri))].join(
          ", ",
        ),
      };
    }),
    passkeys,
    sessions: sessions.map((row) => ({ ...row, current: row.id === current.session.id })),
  };
});

export const revokeSession = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().max(100) }))
  .handler(async ({ data }) => {
    const { user } = await requireOwner();
    const row = await db
      .select({ token: session.token })
      .from(session)
      .where(and(eq(session.id, data.id), eq(session.userId, user.id)))
      .get();
    // Already gone is what was asked for.
    if (row) {
      await auth.api.revokeSession({ body: { token: row.token }, headers: getRequestHeaders() });
    }
  });

/** Removes the tokens too: deleting only the consent would leave them working. */
export const disconnectApp = createServerFn({ method: "POST" })
  .validator(z.object({ clientId: z.string().max(500) }))
  .handler(async ({ data: { clientId } }) => {
    const { user } = await requireOwner();
    await db.batch([
      db
        .delete(oauthConsent)
        .where(and(eq(oauthConsent.clientId, clientId), eq(oauthConsent.userId, user.id))),
      db
        .delete(oauthAccessToken)
        .where(and(eq(oauthAccessToken.clientId, clientId), eq(oauthAccessToken.userId, user.id))),
      db
        .delete(oauthRefreshToken)
        .where(
          and(eq(oauthRefreshToken.clientId, clientId), eq(oauthRefreshToken.userId, user.id)),
        ),
    ]);
  });
