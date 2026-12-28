import { bindings, defineConfig } from "cf/config";

import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  worker: {
    name: "munajat",
    domains: ["munajat.zaidbox.com"],
    compatibilityDate: "2026-12-01",
    compatibilityFlags: ["nodejs_compat"],
    entrypoint: "@tanstack/react-start/server-entry",
    assets: {
      notFoundHandling: "single-page-application",
      runWorkerFirst: ["/api/*", "/_serverFn/*", "/.well-known/*"],
    },
    // OAuth links carry signed query strings, which do not belong in logs.
    observability: { enabled: true, redactQueryString: true },
    env: {
      // The ID lives in package.json, shared with the db:migrate and owner:create scripts.
      DB: bindings.d1({ id: pkg.config.d1, name: "munajat" }),
      BETTER_AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.secret(),
      MCP_TOKEN: bindings.secret(),
      SETUP_CODE: bindings.secret(),
    },
  },
});
