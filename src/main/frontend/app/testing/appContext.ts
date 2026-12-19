// An app context for tests: the real controllers over fakes. Test-only.

import { createApiClient } from "../../core/api/client";
import { testRuntimeConfig } from "../../core/config/testing/runtimeConfig";
import type { CommonPersonalData } from "../../core/queries/personal";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createAppContextFrom, type AppDependencies } from "../appContext";
import type { AppContext } from "../AppProviders";

/** A signed-in user's account data. */
export function testAccountData(battleTag = "Kestrel#123"): CommonPersonalData {
  return {
    account: { id: 1, partition: "GLOBAL", battleTag },
    roles: ["USER"],
    characters: [],
    accountFollowings: [],
    followingCharacters: [],
    discordUser: null,
  };
}

/**
 * Anonymous, empty storage, requests fail unless `fetch` answers them; tests
 * pass the dependencies they depend on.
 */
export function testAppContext(
  overrides: Partial<AppDependencies> & {
    readonly fetch?: typeof globalThis.fetch;
  } = {},
): AppContext {
  const { fetch, ...dependencies } = overrides;
  const config = dependencies.config ?? testRuntimeConfig();
  const storage = new MemoryStorage();
  return createAppContextFrom({
    reportError: () => undefined,
    config,
    client: createApiClient({
      contextPath: config.contextPath,
      applicationVersion: config.applicationVersion,
      getCsrfToken: () => undefined,
      fetch: fetch ?? (() => Promise.reject(new Error("unexpected request"))),
    }),
    accountData: null,
    settings: new SettingsStore(storage),
    storage,
    oauthError: false,
    now: () => Date.parse("2020-01-02T00:00:00Z"),
    ...dependencies,
  });
}
