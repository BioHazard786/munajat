import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

const config = defineConfig({
  // Start signals "render only the shell" through a Node env var that workerd can't see. Without this
  // the home page is baked into index.html, and every other URL fails to hydrate.
  define: { "process.env.TSS_SHELL": JSON.stringify("true") },
  build: {
    // React, the router and Zod are all needed at startup, so splitting them would save nothing.
    chunkSizeWarningLimit: 600,
    // The import cycle it reports is inside TanStack Start's own packages.
    rolldownOptions: { checks: { ineffectiveChunkOptimization: false } },
  },
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart({
      spa: { enabled: true, prerender: { outputPath: "/index.html" } },
    }),
    viteReact(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
});

export default config;
