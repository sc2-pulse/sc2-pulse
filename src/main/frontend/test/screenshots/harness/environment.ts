import { resolve } from "node:path";

export const HARNESS_ENV = {
  baseUrl: "SC2PULSE_SCREENSHOT_BASE_URL",
  wsEndpoint: "SC2PULSE_SCREENSHOT_WS_ENDPOINT",
} as const;

// Playwright finds its config only in the working directory, so it is the project root.
export const PROJECT_ROOT = resolve(process.cwd());
