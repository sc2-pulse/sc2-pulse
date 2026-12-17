import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import type {
  LadderMatch,
  LadderTeamState,
} from "../../../core/queries/matches";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { VodSearchController, VodSearchResult } from "../controller";
import { VodSearchTab } from "./VodSearchTab";

const CONFIG: RuntimeConfig = {
  contextPath: "/sc2",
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
};

const SEASONS = [
  { region: "EU", pulseSeasonId: 1, battlenetId: 1, year: 2020, number: 1 },
  { region: "US", pulseSeasonId: 2, battlenetId: 2, year: 2020, number: 2 },
];
const MAPS = [
  { id: 3, name: "Amber Basin LE" },
  { id: 4, name: "Crystal Reach LE" },
];

function team(id: number): LadderTeam {
  return {
    id,
    rating: 3000 + id,
    wins: 30,
    losses: 20,
    ties: 0,
    divisionId: 1,
    league: { type: 4, queueType: 201, teamType: 0 },
    tierType: 0,
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    members: [
      {
        character: {
          id,
          accountId: id,
          battlenetId: id,
          name: `player${String(id)}#1`,
          realm: 1,
          region: "EU",
        },
        account: { id, battleTag: `tag${String(id)}#1`, partition: "GLOBAL" },
        raceGames: { ZERG: 10 },
      },
    ],
  };
}

// The teams' states at the match (historical mode is on by default).
function teamState(id: number): LadderTeamState {
  return {
    league: { type: 4, queueType: 201, teamType: 0 },
    tier: 0,
    teamState: {
      dateTime: "2020-01-02T00:00:00Z",
      games: 50,
      wins: 30,
      rating: 3000 + id,
      teamId: id,
    },
  };
}

const MATCH: LadderMatch = {
  map: { id: 3, name: "Amber Basin LE" },
  match: {
    date: "2020-01-02T00:00:00Z",
    discriminator: "1",
    duration: 600,
    mapId: 3,
    region: "EU",
    type: "_1V1",
    updated: "2020-01-02T00:00:00Z",
  },
  participants: [
    {
      participant: { decision: "LOSS", matchId: 1, playerCharacterId: 2 },
      team: team(2),
      teamState: teamState(2),
    },
    {
      participant: { decision: "WIN", matchId: 1, playerCharacterId: 1 },
      team: team(1),
      teamState: teamState(1),
      twitchVodUrl: "https://www.twitch.tv/videos/1?t=10s",
      subOnlyTwitchVod: false,
    },
  ],
};

function result(next: string | null): VodSearchResult {
  return {
    params: {
      race: null,
      raceVersus: null,
      ratingMin: null,
      ratingMax: null,
      durationMin: null,
      durationMax: null,
      mapId: null,
      includeSubOnly: false,
    },
    matches: [MATCH],
    next,
  };
}

function renderTab(storage = new MemoryStorage()) {
  let shown: VodSearchResult | null = null;
  const listeners = new Set<() => void>();
  const controller = {
    show: vi.fn<VodSearchController["show"]>(() => Promise.resolve()),
    showMore: vi.fn<VodSearchController["showMore"]>(() => Promise.resolve()),
    getShown: () => shown,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const requests: string[] = [];
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => {
      const url = new URL(request.url);
      requests.push(url.pathname + url.search);
      const body = url.pathname === "/api/seasons" ? SEASONS : MAPS;
      return Promise.resolve(Response.json(body));
    },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={client}>
          <SettingsProvider store={new SettingsStore(storage)}>
            <EntityBufferProvider buffer={createEntityBuffer(() => 0)}>
              {/* The island root is the legacy tab pane. */}
              <section id="search-vod" className="tab-pane">
                {children}
              </section>
            </EntityBufferProvider>
          </SettingsProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </RuntimeConfigProvider>
  );
  render(<VodSearchTab controller={controller} />, { wrapper });
  const showResult = (next: VodSearchResult) => {
    act(() => {
      shown = next;
      for (const listener of listeners) listener();
    });
  };
  const activate = () => {
    act(() => {
      document.getElementById("search-vod")?.classList.add("active");
    });
  };
  return { controller, showResult, activate, requests };
}

const mapSelect = () => screen.getByLabelText<HTMLSelectElement>("Map");
const findButton = () => screen.getByRole("button", { name: "Find" });

describe("VodSearchTab", () => {
  it("loads the current season's maps when the tab is first shown, the search waits for them", async () => {
    const storage = new MemoryStorage();
    storage.setItem("vod-search-map", "4");
    const { activate, requests } = renderTab(storage);

    expect(mapSelect()).toBeDisabled();
    expect(findButton()).toBeDisabled();
    expect(requests).toEqual([]);

    activate();

    await waitFor(() => {
      expect(mapSelect()).toBeEnabled();
    });
    expect(findButton()).toBeEnabled();
    expect(requests).toEqual([
      "/api/seasons?v=1",
      "/api/maps?season=2&teamFormat=_1V1",
    ]);
    expect(Array.from(mapSelect().options, (option) => option.text)).toEqual([
      "All",
      "Amber Basin LE",
      "Crystal Reach LE",
    ]);
    expect(mapSelect().value).toBe("4");
  });

  it("ignores a saved map of another season", async () => {
    const storage = new MemoryStorage();
    storage.setItem("vod-search-map", "99");
    const { activate } = renderTab(storage);

    activate();

    await waitFor(() => {
      expect(mapSelect()).toBeEnabled();
    });
    expect(mapSelect().value).toBe("");
  });

  it("submits every field, the sub-only checkbox only when checked", async () => {
    const user = userEvent.setup();
    const { controller, activate } = renderTab();
    activate();
    await waitFor(() => {
      expect(findButton()).toBeEnabled();
    });

    await user.selectOptions(screen.getByLabelText("Race (PoV)"), "ZERG");
    await user.type(
      screen.getByLabelText("Min", { selector: "#vod-search-duration-min" }),
      "5",
    );
    await user.selectOptions(mapSelect(), "3");
    await user.click(findButton());
    await user.click(screen.getByRole("checkbox", { name: /Sub only/ }));
    await user.click(findButton());

    expect(
      controller.show.mock.calls.map(([fields]) => fields.toString()),
    ).toEqual([
      "race=ZERG&raceVersus=&ratingMin=&ratingMax=&durationMin=5&durationMax=&mapId=3",
      "race=ZERG&raceVersus=&ratingMin=&ratingMax=&durationMin=5&durationMax=&mapId=3&includeSubOnly=true",
    ]);
  });

  it("shows range errors without a search", async () => {
    const user = userEvent.setup();
    const storage = new MemoryStorage();
    storage.setItem("vod-search-rating-min", "4000");
    storage.setItem("vod-search-rating-max", "3000");
    const { controller, activate } = renderTab(storage);
    activate();
    await waitFor(() => {
      expect(findButton()).toBeEnabled();
    });

    await user.click(findButton());

    expect(controller.show).not.toHaveBeenCalled();
    expect(
      screen.getByText("MMR Max must be greater than or equal to MMR Min"),
    ).toBeVisible();
  });

  it("shows matches after a search, with More matches while there is a next page", async () => {
    const user = userEvent.setup();
    const { controller, showResult } = renderTab();
    const results = document.getElementById("search-result-vod-all");
    expect(results).toHaveClass("d-none");

    showResult(result("page2"));

    expect(results).not.toHaveClass("d-none");
    const rows = document.querySelectorAll("#matches-vod tbody tr");
    // The team with a VOD is the main one: first, bold, the VOD link.
    expect(rows[0]?.getAttribute("data-team-id")).toBe("1");
    expect(rows[0]?.querySelector(".team")).toHaveClass("font-weight-bold");
    expect(
      within(rows[0] as HTMLElement).getByLabelText("Twitch VOD"),
    ).toHaveAttribute("href", "https://www.twitch.tv/videos/1?t=10s");
    expect(
      within(rows[1] as HTMLElement).getByRole("button", { name: "VS" }),
    ).toHaveAttribute(
      "href",
      "/sc2/?type=versus&m=1&team1=201-0-2-1.1.1&team2=201-0-2-1.2.1",
    );
    await user.click(screen.getByRole("button", { name: "More matches" }));
    expect(controller.showMore).toHaveBeenCalledOnce();

    showResult(result(null));

    expect(screen.getByText("More matches")).toHaveClass("d-none");
  });
});
