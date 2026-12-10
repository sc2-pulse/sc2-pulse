// @vitest-environment node
import { describe, expect, it } from "vitest";
import { AppProviders } from "../../app/AppProviders";
import { ISLANDS } from "../../app/islands";
import { SOCIAL_MEDIA } from "../../core/domain/enums";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { renderOnServer } from "./renderOnServer";

const CONTEXT = {
  config: {
    contextPath: "",
    applicationVersion: "1",
    debug: false,
    authenticatedName: null,
    sessionTimeoutSeconds: 1800,
    alternativeUpdateRegions: [],
    matchBatchSize: 10,
    patchLastBuild: 0,
    streamServices: [SOCIAL_MEDIA.TWITCH],
  },
  settings: new SettingsStore(new MemoryStorage()),
};

describe("island SSR smoke", () => {
  it.each(Object.entries(ISLANDS))("renders %s on the server", (_, island) => {
    expect(
      renderOnServer(<AppProviders context={CONTEXT}>{island()}</AppProviders>),
    ).not.toBe("");
  });
});
