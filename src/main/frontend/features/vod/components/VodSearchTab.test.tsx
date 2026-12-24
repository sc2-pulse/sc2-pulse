import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type {
  LadderMatch,
  LadderTeamState,
} from "../../../core/queries/matches";
import type { LadderTeam } from "../../../core/queries/teams";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { NavigatorProvider } from "../../../ui/links";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { vodSearchUrlPages } from "../urlQuery";
import { VodSearchTab } from "./VodSearchTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CONFIG = testRuntimeConfig({ contextPath: "/sc2" });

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

let submitted: string[];

beforeEach(() => {
  submitted = [];
});

/** The tab at `search`, shown; `matches`: the URL's loaded page. */
function renderTab({
  search = "",
  saved = {},
  matches,
  active = true,
}: {
  search?: string;
  saved?: Record<string, string>;
  matches?: readonly LadderMatch[];
  active?: boolean;
} = {}) {
  const storage = new MemoryStorage(saved);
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
  if (matches !== undefined) {
    const query = vodSearchUrlPages(client, new URLSearchParams(search));
    queryClient.setQueryData(query.queryKey, {
      pages: [{ matches, next: null }],
      pageParams: [null],
    });
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RuntimeConfigProvider config={CONFIG}>
      <QueryClientProvider client={queryClient}>
        <ApiClientProvider client={client}>
          <SettingsProvider store={new SettingsStore(storage)}>
            <NavigatorProvider
              navigate={(href, options) => {
                if (options?.submitted === true) submitted.push(href);
              }}
            >
              <EntityBufferProvider buffer={createEntityBuffer(() => 0)}>
                {children}
              </EntityBufferProvider>
            </NavigatorProvider>
          </SettingsProvider>
        </ApiClientProvider>
      </QueryClientProvider>
    </RuntimeConfigProvider>
  );
  const tab = (isActive: boolean, url: string) => (
    <section className={isActive ? "tab-pane active" : "tab-pane"}>
      <VodSearchTab
        search={url}
        showError={(error) => {
          throw error;
        }}
      />
    </section>
  );
  const { rerender } = render(tab(active, search), { wrapper });
  return {
    storage,
    requests,
    activate: () => {
      rerender(tab(true, search));
    },
    showUrl: (url: string) => {
      rerender(tab(true, url));
    },
  };
}

const mapSelect = () => screen.getByLabelText<HTMLSelectElement>("Map");
const findButton = () => screen.getByRole("button", { name: "Find" });

async function mapsLoaded() {
  await waitFor(() => {
    expect(mapSelect()).toBeEnabled();
  });
}

describe("VodSearchTab", () => {
  it("loads the current season's maps when the tab is first shown, a submit waits for them", async () => {
    const { activate, requests } = renderTab({
      search: "mapId=4",
      active: false,
    });

    expect(mapSelect()).toBeDisabled();
    expect(findButton()).toBeDisabled();
    expect(requests).toEqual([]);

    activate();

    await mapsLoaded();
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
    expect(mapSelect()).toHaveValue("4");
  });

  it("shows a link's map of another season", async () => {
    renderTab({ search: "mapId=99" });

    await mapsLoaded();
    expect(mapSelect()).toHaveDisplayValue("Map 99");
  });

  it("submits the URL of the set fields and saves them", async () => {
    const user = userEvent.setup();
    const { storage } = renderTab();
    await mapsLoaded();

    await user.click(findButton());
    await user.selectOptions(screen.getByLabelText("Race (PoV)"), "ZERG");
    await user.type(
      screen.getByLabelText("Min", { selector: "#vod-search-duration-min" }),
      "5",
    );
    await user.selectOptions(mapSelect(), "3");
    await user.click(findButton());
    await user.click(screen.getByRole("checkbox", { name: /Sub only/ }));
    await user.click(findButton());

    expect(submitted).toEqual([
      "/sc2/search/vods",
      "/sc2/search/vods?race=ZERG&durationMin=5&mapId=3",
      "/sc2/search/vods?race=ZERG&durationMin=5&mapId=3&includeSubOnly=true",
    ]);
    expect(storage.getItem("vod-search-race")).toBe("ZERG");
    expect(storage.getItem("vod-search-duration-min")).toBe("5");
    expect(storage.getItem("vod-search-map")).toBe("3");
    expect(storage.getItem("vod-search-include-sub-only")).toBe("true");
  });

  it("shows range errors without a search, until another one is shown", async () => {
    const user = userEvent.setup();
    const { showUrl } = renderTab({ search: "ratingMin=4000" });
    await mapsLoaded();
    const text = "MMR Max must be greater than or equal to MMR Min";

    await user.type(
      screen.getByLabelText("Max", { selector: "#vod-search-rating-max" }),
      "3000",
    );
    await user.click(findButton());

    expect(submitted).toEqual([]);
    expect(screen.getByText(text)).toBeVisible();

    showUrl("ratingMin=3500");

    expect(screen.queryByText(text)).toBeNull();
    expect(
      screen.getByLabelText("Min", { selector: "#vod-search-rating-min" }),
    ).toHaveValue(3500);
  });

  it("shows the matches; the team with a VOD is the main one", () => {
    renderTab({ matches: [MATCH] });

    const rows = document.querySelectorAll("#matches-vod tbody tr");
    // First, bold, the VOD link.
    expect(rows[0]?.getAttribute("data-team-id")).toBe("1");
    expect(rows[0]?.querySelector(".team")).toHaveClass("font-weight-bold");
    expect(
      within(rows[0] as HTMLElement).getByLabelText("Twitch VOD"),
    ).toHaveAttribute("href", "https://www.twitch.tv/videos/1?t=10s");
    expect(
      within(rows[1] as HTMLElement).getByRole("button", { name: "VS" }),
    ).toHaveAttribute(
      "href",
      "/sc2/versus?team1=201-0-2-1.1.1&team2=201-0-2-1.2.1",
    );
  });
});
