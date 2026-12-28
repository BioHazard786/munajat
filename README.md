# Munajat

A place to keep duas and read them anywhere, online or offline. Everyone can read, search, filter, sort and share, and keep favorites and pins on their own device. Only the owner can add, edit or delete, and their favorites and pins sync between the devices they sign in on.

Tap a dua to read it. Pin the ones you are learning to keep them on top, and press the pin again later to unpin them.

A dua has one category and any number of tags, such as forgiveness or gratitude. The reading view can turn a dua into an image to share, which also works offline.

Choose a category, a tag or Favorites and press "Start routine" to read it in order. Each dua is counted, the next one opens by itself, and today's progress stays on the device until midnight.

TanStack Start (SPA mode), Cloudflare Workers, D1 with Drizzle, Better Auth, Dexie, shadcn with Base UI.

## Run it

Needs Bun 1.5+ and Node 22.18+. Never pass `--bun` to Vite or `cf`: `cloudflare.config.ts` cannot load on Bun.

```bash
bun install
printf 'BETTER_AUTH_SECRET=%s\nBETTER_AUTH_URL=http://localhost:3000\nMCP_TOKEN=%s\nSETUP_CODE=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" "$(openssl rand -hex 16)" > .dev.vars
bun run db:migrate:local
bun run dev
```

Then press "Owner sign in" and create the owner's account with the `SETUP_CODE` from `.dev.vars`.

The service worker only runs in a production build: `bun run build && bun run preview --port 3000`.

## Check it

`bun run check`, `bun run lint`, `bun run fmt` and `bun test`. Run `dev` or `build` once first, because they generate the Cloudflare types.

## Change the database

Edit `src/db/schema.ts`, then run `bun run db:generate` and `bun run db:migrate:local`.

## Let an agent add and edit duas

The app is an MCP server at `/api/mcp`. An agent can search duas, add new ones and suggest edits, but not delete. Everyone sees what an agent adds right away, labelled "Not checked yet" until the owner presses "Mark checked". A suggested edit changes nothing: only the owner sees it, next to the current text, and approves or discards it.

**ChatGPT, Gemini and Claude:** add a custom MCP server or connector on their website with the address `https://your-domain/api/mcp`. Choose OAuth if asked, and leave the client ID and secret empty, because the app registers itself. Sign in as the owner and press Allow.

**Agents that can send a fixed token**, such as Claude Code:

```bash
claude mcp add --transport http --scope user munajat https://your-domain/api/mcp --header "Authorization: Bearer <MCP_TOKEN>"
```

Anyone with the token can add duas and suggest edits. To revoke it, change `MCP_TOKEN` and deploy again.

## See who has access

"Your account" lists the passkeys, signed-in devices and connected apps, and can remove each one. Revoking a device doesn't disconnect apps. Agents that use `MCP_TOKEN` aren't listed.

## Deploy

Choose the final domain first. Passkeys are tied to it and must be added again if it changes.

1. `bunx cf d1 create --name munajat`, then put the ID it prints in `package.json` under `config.d1`. Put your domain in `cloudflare.config.ts` under `domains`; it must be on the same Cloudflare account.
2. `bun run db:migrate:remote`
3. Put the live values of `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (`https://…`, no trailing slash) `MCP_TOKEN` (a new `openssl rand -hex 32`) and `SETUP_CODE` (a new `openssl rand -hex 16`) in `.env.production.local`, which git ignores.
4. `bun run build && bunx cf deploy --prebuilt --secrets-file .env.production.local`. Later deploys: `bun run deploy`, after `bun run db:migrate:remote` if `drizzle/` has a new migration.
5. Open `https://your-domain/setup` and create the owner's account with that `SETUP_CODE`. The page closes once the account exists.

### Deploy on every push

Do the steps above once first. Then, in the Cloudflare dashboard, open the `munajat` Worker, go to Settings > Builds and connect the GitHub repository:

- Production branch: `main`. Turn preview builds off, because they aren't set up here.
- Build command: `bun run build`
- Deploy command: `bun run db:migrate:remote && bunx cf deploy --prebuilt`
- Build variable: `BETTER_AUTH_URL`, with the live address. The build fails without it.
- API token: add Account > D1 > Edit to the token Cloudflare creates, or the migration is refused.

Migrations run before the new code goes live, and a failed migration stops the deploy. The live secrets stay on the Worker.

To change the email or a forgotten password later, run `bun run owner:create --remote`. It signs out every device.
