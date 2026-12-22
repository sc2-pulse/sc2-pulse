import { resolve } from "node:path";

export const HARNESS_ENV = {
  baseUrl: "SC2PULSE_SCREENSHOT_BASE_URL",
  wsEndpoint: "SC2PULSE_SCREENSHOT_WS_ENDPOINT",
} as const;

export const PROJECT_ROOT = resolve(import.meta.dirname, "../../../../../..");
