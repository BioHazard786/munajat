import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import { auth } from "./auth";

/** Who is asking, read only from the signed part of the address so it can't be faked. */
export const getConsentRequest = createServerFn({ method: "POST" })
  .validator(z.string().max(10_000))
  .handler(async ({ data }) => {
    const params = new URLSearchParams(data);
    const signed = new Set(["sig", "ba_param", ...params.getAll("ba_param")]);
    const query = new URLSearchParams([...params].filter(([key]) => signed.has(key)));
    const { secret } = await auth.$context;
    const clientId = query.get("client_id");
    const redirectUri = query.get("redirect_uri");
    if (!clientId || !redirectUri || !(await verifyOAuthQueryParams(query.toString(), secret))) {
      throw new Error("This request has expired. Go back to the app and connect again.");
    }
    const client = await auth.api.getOAuthClientPublic({
      headers: getRequestHeaders(),
      query: { client_id: clientId },
    });
    // Apps on this computer can use an address without a host, so show all of it.
    return { name: client.client_name, sendsTo: new URL(redirectUri).host || redirectUri };
  });
