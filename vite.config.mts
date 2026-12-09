import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL("src/main/frontend", import.meta.url));
const outDir = fileURLToPath(
  new URL("target/classes/static/app", import.meta.url),
);

export default defineConfig(({ command }) => ({
  root,
  // Caches go to the root node_modules (git-ignored), not under the Vite root.
  cacheDir: fileURLToPath(new URL("node_modules/.vite", import.meta.url)),
  // Relative in builds: the app may be deployed under a servlet context path.
  base: command === "build" ? "./" : "/",
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    port: 5173,
    strictPort: true,
    // The Spring app (another origin) loads modules from the dev server.
    cors: true,
  },
  build: {
    outDir,
    emptyOutDir: true,
    manifest: "manifest.json",
    rolldownOptions: {
      input: { index: `${root}/index.ts` },
    },
  },
  test: {
    environment: "happy-dom",
    include: ["**/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.ts"],
    restoreMocks: true,
  },
}));
