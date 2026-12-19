// A runtime config for tests. Test-only.

import type { RuntimeConfig } from "../runtimeConfig";

// Neutral values: anonymous, nothing optional configured. Tests that depend on
// a value set it, even if it equals the default.
const DEFAULT_TEST_RUNTIME_CONFIG: RuntimeConfig = Object.freeze({
  contextPath: "",
  applicationVersion: "1",
  debug: false,
  authenticatedName: null,
  roles: [],
  sessionTimeoutSeconds: 1800,
  alternativeUpdateRegions: [],
  matchBatchSize: 10,
  patchLastBuild: 0,
  streamServices: [],
  battleNetGlobalLoginEnabled: false,
  playerComplaintPolicyLink: null,
  followingMax: 0,
  characterReportInfo: null,
});

/** A complete runtime config: the defaults with the test's own values. */
export function testRuntimeConfig(
  overrides: Partial<RuntimeConfig> = {},
): RuntimeConfig {
  return { ...DEFAULT_TEST_RUNTIME_CONFIG, ...overrides };
}
