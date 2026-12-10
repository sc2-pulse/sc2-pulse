// @vitest-environment node
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProviders, type AppContext } from "../../app/AppProviders";
import { ISLANDS } from "../../app/islands";
import { createAppQueryClient } from "../../app/queryClient";
import { createApiClient } from "../../core/api/client";
import { SOCIAL_MEDIA } from "../../core/domain/enums";
import {
  seasonStateQuery,
  type LadderSeasonState,
} from "../../core/queries/seasonState";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import type { OnlineController } from "../../features/online";
import { renderOnServer } from "./renderOnServer";

const SHOWN_PERIOD = { to: 1578009600000, period: "WEEK" } as const;
const SEASON_STATES: LadderSeasonState[] = [
  {
    season: {
      battlenetId: 1,
      end: "2020-02-01",
      id: 1,
      region: "EU",
      start: "2020-01-01",
      year: 2020,
      number: 1,
    },
    seasonState: {
      periodStart: "2020-01-02T00:00:00Z",
      playerCount: 10,
      gamesPlayed: 20,
      seasonId: 1,
      totalGamesPlayed: 30,
    },
  },
];

function context(shown: typeof SHOWN_PERIOD | null): AppContext {
  const queryClient = createAppQueryClient();
  const api = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests on the server")),
  });
  queryClient.setQueryData(
    seasonStateQuery(api, SHOWN_PERIOD.to, SHOWN_PERIOD.period).queryKey,
    SEASON_STATES,
  );
  const online: OnlineController = {
    show: () => Promise.resolve(),
    getShown: () => shown,
    subscribe: () => () => undefined,
  };
  return {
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
    queryClient,
    api,
    online,
  };
}

function render(island: (context: AppContext) => ReactNode, ctx: AppContext) {
  return renderOnServer(
    <AppProviders context={ctx}>{island(ctx)}</AppProviders>,
  );
}

describe("island SSR smoke", () => {
  it.each(Object.entries(ISLANDS))("renders %s on the server", (_, island) => {
    expect(render(island, context(null))).not.toBe("");
  });

  it("renders the online charts on the server", () => {
    expect(
      render(ISLANDS["online"] ?? (() => null), context(SHOWN_PERIOD)),
    ).toContain('id="online-players-chart"');
  });
});
