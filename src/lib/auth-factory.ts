import { mcp } from "@better-auth/mcp";
import { passkey } from "@better-auth/passkey";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { jwt } from "better-auth/plugins";

import * as authSchema from "@/db/auth-schema";
import type { Db } from "@/db/client";

import { hashPassword, verifyPassword } from "./password-hash";
import { allowRedirectUri } from "./redirect-uri";

interface AuthConfig {
  baseURL: string;
  db: Db;
  extraPlugins?: Parameters<typeof betterAuth>[0]["plugins"];
  secret: string;
}

const DAY = 60 * 60 * 24;

/** The address agents connect to. Their access tokens are only valid for it. */
export const mcpUrl = (baseURL: string) => `${baseURL}/api/mcp`;

export const createAuth = (config: AuthConfig) =>
  betterAuth({
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    baseURL: config.baseURL,
    database: drizzleAdapter(config.db, { provider: "sqlite", schema: authSchema }),
    // Would hand out session tokens signed with the same key as the agents' access tokens.
    disabledPaths: ["/token"],
    emailAndPassword: {
      // The only account is the owner's, made by scripts/create-owner.ts.
      // Every server function treats "signed in" as "owner", so keep this on.
      disableSignUp: true,
      enabled: true,
      minPasswordLength: 10,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    plugins: [
      passkey({
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        origin: new URL(config.baseURL).origin,
        rpID: new URL(config.baseURL).hostname,
        rpName: "Munajat",
      }),
      jwt({ disableSettingJwtHeader: true }),
      // Lets ChatGPT, Gemini and Claude register themselves. They get nothing until the owner
      // signs in and approves them on the consent page.
      mcp({
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        clientRegistrationDefaultApplicationType: "infer",
        consentPage: "/consent",
        loginPage: "/login",
        resource: mcpUrl(config.baseURL),
        scopes: ["duas", "offline_access"],
        validateRedirectUri: allowRedirectUri,
      }),
      ...(config.extraPlugins ?? []),
    ],
    // Off by default on Workers, which never set NODE_ENV. Without it, passwords can be guessed freely.
    rateLimit: { enabled: true, storage: "database" },
    secret: config.secret,
    // 400 days is the longest browsers keep a cookie; each day of use renews it.
    session: { expiresIn: DAY * 400, updateAge: DAY },
  });
