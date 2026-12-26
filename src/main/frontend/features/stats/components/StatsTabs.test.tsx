import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { LOADING_STATUS } from "../../../core/domain/enums";
import { seasonsQuery } from "../../../core/queries/seasons";
import type { LadderFilter } from "../../../core/queries/stats";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { LadderStats } from "../urlQuery";
import { MatchUpTab } from "./MatchUpTab";
import { RaceTab } from "./RaceTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const API = createApiClient({
  contextPath: "",
  applicationVersion: "1",
  getCsrfToken: () => undefined,
  fetch: (request) => fetch(request),
});
const CONFIG = testRuntimeConfig();
const FILTER: LadderFilter = {
  season: 1,
  queue: "LOTV_1V1",
  teamType: "ARRANGED",
  regions: ["US"],
  leagues: ["MASTER"],
};
const FILM = {
  maps: { "1": { id: 1, name: "Alpha" } },
  specs: {
    "10": { id: 10, race: "TERRAN", versusRace: "ZERG", frameDuration: "PT1M" },
  },
  films: {
    "1": {
      id: 1,
      mapStatsFilmSpecId: 10,
      mapId: 1,
      leagueTierId: 1,
      crossTier: false,
    },
  },
  frames: [{ mapStatsFilmId: 1, number: 0, wins: 6, games: 10 }],
};

const server = setupServer();
beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function renderTab(tab: ReactNode, storage = new MemoryStorage()) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  queryClient.setQueryData(seasonsQuery(API, "1").queryKey, []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={new SettingsStore(storage)}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={API}>{children}</ApiClientProvider>
        </QueryClientProvider>
      </SettingsProvider>
    </RuntimeConfigProvider>
  );
  return render(<section className="tab-pane">{tab}</section>, {
    wrapper,
  });
}

describe("MatchUpTab", () => {
  it("loads the selected tiers once its tab is shown", async () => {
    const requested: string[] = [];
    server.use(
      http.get("*/api/stats/balance-reports", ({ request }) => {
        const params = new URL(request.url).searchParams;
        requested.push(
          `${String(params.get("league"))} ${String(params.get("tier"))} ${params.getAll("region").join()}`,
        );
        return HttpResponse.json(params.get("league") === "MASTER" ? FILM : {});
      }),
    );
    const { container } = renderTab(<MatchUpTab filter={FILTER} />);
    const statsContainer = document.getElementById("stats-match-up-container");
    expect(statsContainer).toHaveClass("loading-none");
    expect(requested).toEqual([]);

    act(() => {
      container.querySelector(".tab-pane")?.classList.add("active");
    });

    expect(await screen.findByRole("table")).toHaveClass("matrix");
    // With the ladder form's regions.
    expect(requested.toSorted()).toEqual([
      "GRANDMASTER FIRST US",
      "MASTER FIRST US",
    ]);
    expect(statsContainer).toHaveClass("loading-complete");
    // TvZ on Alpha and in total.
    expect(screen.getAllByText("60.00%", { selector: ".main" })).toHaveLength(
      2,
    );
    expect(
      document.getElementById("stats-map-film-duration-win-rate-chart"),
    ).not.toBeNull();
  });

  it("has no stats outside 1v1", () => {
    renderTab(<MatchUpTab filter={{ ...FILTER, queue: "LOTV_2V2" }} />);
    expect(screen.getByText("Stats not found")).toBeVisible();
  });
});

describe("RaceTab", () => {
  it("explains that race team counts need 1v1", () => {
    const stats: LadderStats = {
      filter: { ...FILTER, queue: "LOTV_2V2" },
      loadedAt: 0,
      playerBase: [],
      activity: {},
      leagueStats: [],
      tierThresholds: {},
      failure: undefined,
    };
    renderTab(<RaceTab stats={stats} status={LOADING_STATUS.COMPLETE} />);

    expect(
      screen.getByText(/Only in 1v1 mode each race has a separate team/),
    ).toBeVisible();
    expect(document.getElementById("games-played-race")).toHaveClass("d-none");
  });
});
