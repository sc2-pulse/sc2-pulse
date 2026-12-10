import { defineConfig } from "@playwright/test";
import { HARNESS_ENV } from "./src/main/frontend/test/screenshots/harness/environment";

const wsEndpoint = process.env[HARNESS_ENV.wsEndpoint];

// Screenshot tests (plan §10.3): fixture-served pages, no backend, browser in a container.
export default defineConfig({
  testDir: "src/main/frontend/test/screenshots",
  testMatch: "**/*.spec.ts",
  globalSetup: "src/main/frontend/test/screenshots/harness/globalSetup.ts",
  // Baselines are local only, never committed (plan decision log 2026-12-09).
  snapshotPathTemplate:
    ".screenshot-baselines/{testFilePath}/{arg}{-projectName}{ext}",
  outputDir: "target/playwright/results",
  reporter: [
    ["list"],
    ["html", { outputFolder: "target/playwright/report", open: "never" }],
  ],
  forbidOnly: true,
  fullyParallel: true,
  use: {
    // Set by globalSetup; undefined while the config is loaded before it runs.
    ...(process.env[HARNESS_ENV.baseUrl] === undefined
      ? {}
      : { baseURL: process.env[HARNESS_ENV.baseUrl] }),
    ...(wsEndpoint === undefined
      ? {}
      : { connectOptions: { wsEndpoint, exposeNetwork: "<loopback>" } }),
    browserName: "chromium",
    viewport: { width: 1366, height: 768 },
    deviceScaleFactor: 1,
    locale: "en-US",
    timezoneId: "UTC",
    colorScheme: "light",
    reducedMotion: "reduce",
  },
  expect: {
    toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css" },
  },
});
