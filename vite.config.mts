import babel from "@rolldown/plugin-babel";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { remoteApi } from "./src/main/frontend/dev/remoteApi.ts";

const root = fileURLToPath(new URL("src/main/frontend", import.meta.url));
const outDir = fileURLToPath(
  new URL("target/classes/static/app", import.meta.url),
);
// Caches go to the root node_modules (git-ignored), not under the Vite root.
const cacheDir = fileURLToPath(new URL("node_modules/.vite", import.meta.url));

// Frontend-only dev mode: the instance that answers the API requests.
const remoteApiUrl = process.env.SC2PULSE_API_URL ?? "";

// `vite build --mode util-lib`: the public ESM util bundle.
const utilLibConfig = {
  root,
  cacheDir,
  publicDir: false as const,
  build: {
    outDir: fileURLToPath(
      new URL("target/classes/static/script/shared", import.meta.url),
    ),
    emptyOutDir: false,
    minify: true,
    lib: {
      entry: `${root}/util-lib.ts`,
      formats: ["es" as const],
      fileName: () => "sc2pulse-util.min.js",
    },
    // Lib mode keeps whitespace in ES output by default.
    rolldownOptions: { output: { minify: true } },
  },
};

export default defineConfig(({ command, mode, isPreview }) =>
  mode === "util-lib"
    ? utilLibConfig
    : {
        root,
        cacheDir,
        // Relative in builds: the app may be deployed under a servlet context path.
        base: command === "build" ? "./" : "/",
        plugins: [
          react(),
          babel({ presets: [reactCompilerPreset()] }),
          command === "serve" &&
            mode !== "test" &&
            !isPreview &&
            remoteApiUrl !== "" &&
            remoteApi(remoteApiUrl),
        ],
        server: {
          port: 5173,
          strictPort: true,
          // The Spring app (another origin) loads modules from the dev server:
          // Vite's default CORS rule allows any localhost origin.
        },
        build: {
          outDir,
          emptyOutDir: true,
          manifest: "manifest.json",
          rolldownOptions: {
            input: { index: `${root}/index.ts` },
            output: {
              codeSplitting: {
                groups: [
                  {
                    // Libraries change less often than the app: browsers keep
                    // this file cached across most deployments.
                    name: "vendor",
                    test: /[\\/]node_modules[\\/](react|react-dom|scheduler|use-sync-external-store|@tanstack|zod|luxon|openapi-fetch|@floating-ui|zustand)[\\/]/,
                  },
                ],
              },
            },
          },
        },
        test: {
          environment: "happy-dom",
          include: ["**/*.test.{ts,tsx}"],
          setupFiles: ["./test/setup.ts"],
          restoreMocks: true,
        },
      },
);
