/**
 * Creates the owner account, or changes its email and password. Passkeys are kept; sessions are signed out.
 *   bun run owner:create            local database
 *   bun run owner:create --remote   live database
 */
import { spawnSync } from "node:child_process";

import { z } from "zod";

import pkg from "../package.json" with { type: "json" };
import { hashPassword } from "../src/lib/password-hash";

const remote = process.argv.includes("--remote");
const echo = (on: boolean) => spawnSync("stty", [on ? "echo" : "-echo"], { stdio: "inherit" });

const email = z.email().parse(prompt("Email:")?.trim().toLowerCase());
echo(false);
const password = prompt("Password (at least 10 characters):") ?? "";
const repeated = prompt("\nRepeat password:");
echo(true);
console.log();
if (password.length < 10 || password !== repeated) {
  console.error("Passwords must match and have at least 10 characters. Nothing was changed.");
  process.exit(1);
}

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;
const hash = quote(await hashPassword(password));
const now = Date.now();
// One fixed id, so there can only ever be one owner.
const sql = [
  `INSERT INTO user (id, name, email, email_verified, created_at, updated_at)
   VALUES ('owner', 'Owner', ${quote(email)}, 1, ${now}, ${now})
   ON CONFLICT (id) DO UPDATE SET email = excluded.email, updated_at = excluded.updated_at`,
  `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
   VALUES ('owner', 'owner', 'credential', 'owner', ${hash}, ${now}, ${now})
   ON CONFLICT (id) DO UPDATE SET password = excluded.password, updated_at = excluded.updated_at`,
  "DELETE FROM session",
].join(";\n");

const { status } = spawnSync(
  "node_modules/.bin/cf",
  [
    ...["d1", "raw", pkg.config.d1, "--quiet", "--sql", sql],
    ...(remote ? [] : ["--local", "--persist-to", ".cloudflare/state"]),
  ],
  { stdio: ["inherit", "ignore", "inherit"] },
);
if (status !== 0) {
  console.error("The database rejected the change.");
  process.exit(1);
}
console.log(`Owner ${email} is ready in the ${remote ? "live" : "local"} database.`);
