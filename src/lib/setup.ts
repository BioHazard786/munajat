import { createServerFn } from "@tanstack/react-start";
import { setResponseStatus } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

import { db } from "@/db";
import { account, user } from "@/db/auth-schema";

import { hashPassword } from "./password-hash";
import { sameSecret } from "./same-secret";

/** True until the owner's account exists. Leaving SETUP_CODE empty turns the setup page off. */
export const needsSetup = createServerFn({ method: "GET" }).handler(
  async () => Boolean(env.SETUP_CODE) && !(await db.select({ id: user.id }).from(user).get()),
);

const refuse = (status: number, message: string) => {
  setResponseStatus(status);
  return new Error(message);
};

const ownerInput = z.object({
  code: z.string().trim().max(200, "That setup code isn’t right."),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .max(128, "Use 128 characters or fewer"),
});

export const createOwner = createServerFn({ method: "POST" })
  .validator((input: z.input<typeof ownerInput>) => {
    const { data, error } = ownerInput.safeParse(input);
    if (error) {
      // Zod's own message is a block of JSON.
      throw refuse(400, error.issues[0]?.message ?? "Check the form and try again.");
    }
    return data;
  })
  .handler(async ({ data }) => {
    if (!env.SETUP_CODE || !sameSecret(data.code, env.SETUP_CODE)) {
      throw refuse(403, "That setup code isn’t right.");
    }
    if (await db.select({ id: user.id }).from(user).get()) {
      throw refuse(409, "The owner account already exists. Sign in instead.");
    }
    const password = await hashPassword(data.password);
    const now = new Date();
    try {
      // The same fixed id as scripts/create-owner.ts. If two people submit at once, the second
      // insert breaks the primary key and the whole batch is undone.
      await db.batch([
        db.insert(user).values({
          createdAt: now,
          email: data.email,
          emailVerified: true,
          id: "owner",
          name: "Owner",
          updatedAt: now,
        }),
        db.insert(account).values({
          accountId: "owner",
          createdAt: now,
          id: "owner",
          password,
          providerId: "credential",
          updatedAt: now,
          userId: "owner",
        }),
      ]);
    } catch (error) {
      // The outer error lists the values, including the password hash. Only the cause is safe to log.
      console.error("Creating the owner failed:", error instanceof Error ? error.cause : "");
      throw refuse(500, "Couldn’t create the account. Reload the page and try again.");
    }
  });
