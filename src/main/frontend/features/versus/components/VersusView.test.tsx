import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import {
  versusSearchParams,
  type VersusParams,
} from "../../../core/domain/versus";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { Clan } from "../../../core/queries/clans";
import type {
  LadderMatch,
  LadderMatchParticipant,
} from "../../../core/queries/matches";
import type { LadderTeam } from "../../../core/queries/teams";
import { VERSUS_MATCH_TYPE } from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { VersusOpenerProvider } from "../../../ui/versusOpener";
import type { VersusShown } from "../urlQuery";
import { VersusView } from "./VersusView";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CLAN_1: Clan = { id: 1, tag: "AURA", region: "EU", name: "Aurora" };
const CLAN_2: Clan = { id: 2, tag: "NRTH", region: "EU", name: "North" };

function member(id: number, clan: Clan): LadderTeamMember {
  return {
    character: {
      id,
      accountId: id,
      battlenetId: id,
      realm: 1,
      region: "EU",
      name: `Name${String(id)}#123`,
    },
    account: { id, partition: "GLOBAL", battleTag: `Tag${String(id)}#456` },
    clan,
  };
}

function team(id: number, clan: Clan): LadderTeam {
  return {
    id,
    rating: 3000,
    wins: 10,
    losses: 10,
    ties: 0,
    divisionId: 1,
    league: { type: 4, queueType: 201, teamType: 0 },
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    members: [member(id, clan)],
  };
}

function participant(
  owner: LadderTeam,
  decision: "WIN" | "LOSS",
): LadderMatchParticipant {
  return {
    participant: { decision, matchId: 1, playerCharacterId: owner.id ?? 0 },
    team: owner,
    teamState: {
      league: { type: 4, queueType: 201, teamType: 0 },
      tier: 1,
      teamState: {
        dateTime: "2020-01-01T00:00:00Z",
        games: 20,
        wins: 10,
        rating: 3000,
        teamId: owner.id ?? 0,
      },
    },
  };
}

const TEAM_1 = team(11, CLAN_1);
const TEAM_2 = team(12, CLAN_2);
const MATCH: LadderMatch = {
  map: { id: 1, name: "Map" },
  match: {
    date: "2020-01-02T00:00:00Z",
    discriminator: "d",
    duration: 600,
    mapId: 1,
    region: "EU",
    type: "_1V1",
    updated: "2020-01-02T00:00:00Z",
  },
  participants: [participant(TEAM_2, "LOSS"), participant(TEAM_1, "WIN")],
};

const PARAMS: VersusParams = {
  clan1: [1],
  team1: [],
  clan2: [2],
  team2: [],
  matchType: ["_1V1"],
};

// One match is a full page.
const CONFIG = testRuntimeConfig({ matchBatchSize: 1 });

const SEARCH = versusSearchParams(PARAMS).toString();

function shown(changes: Partial<VersusShown> = {}): VersusShown {
  return {
    params: PARAMS,
    versus: {
      clansGroup1: [CLAN_1],
      teamsGroup1: [],
      clansGroup2: [],
      teamsGroup2: [TEAM_2],
      summary: { matches: 3, wins: 2, losses: 1 },
      matches: { navigation: {}, result: [MATCH] },
    },
    matches: [MATCH],
    loadedAt: 0,
    ...changes,
  };
}

function setup() {
  const opened: string[] = [];
  const requests: string[] = [];
  const errors: unknown[] = [];
  // The answers to the next matches' requests.
  const pages: Response[] = [];
  const settings = new SettingsStore(new MemoryStorage());
  const buffer = createEntityBuffer(() => 0);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => {
      const url = new URL(request.url);
      requests.push(url.pathname + url.search);
      return Promise.resolve(
        pages.shift() ?? new Response(null, { status: 500 }),
      );
    },
  });
  const { rerender } = render(<></>, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={CONFIG}>
        <SettingsProvider store={settings}>
          <QueryClientProvider client={queryClient}>
            <ApiClientProvider client={client}>
              <EntityBufferProvider buffer={buffer}>
                <VersusOpenerProvider
                  open={(params) =>
                    opened.push(versusSearchParams(params).toString())
                  }
                >
                  {children}
                </VersusOpenerProvider>
              </EntityBufferProvider>
            </ApiClientProvider>
          </QueryClientProvider>
        </SettingsProvider>
      </RuntimeConfigProvider>
    ),
  });
  const show = (
    versus: VersusShown | undefined,
    status: LoadingStatus = LOADING_STATUS.COMPLETE,
    search = SEARCH,
  ) => {
    rerender(
      <VersusView
        search={search}
        versus={versus}
        status={status}
        showError={(error) => errors.push(error)}
      />,
    );
  };
  return { opened, requests, errors, pages, settings, show };
}

function table(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`#${id} expected`);
  return element;
}

describe("VersusView", () => {
  it("shows only the form and the request's status until it's loaded", () => {
    const { show } = setup();

    show(undefined, LOADING_STATUS.IN_PROGRESS);

    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    expect(screen.getByLabelText("Type")).toHaveValue("_1V1");
    expect(screen.queryByText("Summary")).toBeNull();
    show(undefined, LOADING_STATUS.ERROR);
    expect(screen.getByLabelText("Failed to load data")).toBeInTheDocument();
    expect(screen.queryByText("Summary")).toBeNull();
  });

  it("shows the groups that have entities, the summary and the matches", () => {
    const { show } = setup();

    show(shown());

    expect(table("versus-clans1")).not.toHaveClass("d-none");
    expect(within(table("versus-clans1")).getByText("AURA")).toBeVisible();
    expect(table("versus-teams1")).toHaveClass("d-none");
    expect(table("versus-clans2")).toHaveClass("d-none");
    expect(table("versus-teams2")).toHaveTextContent("Name12");
    expect(table("versus-result-1")).toHaveTextContent("2");
    expect(table("versus-result-2")).toHaveTextContent("1");
  });

  it("highlights the first group's members and links it to the other teams", async () => {
    const user = userEvent.setup();
    const { opened, show } = setup();
    show(shown());
    const rows = table("matches-versus").querySelectorAll("tbody tr");

    // The first clan's team won: first, bold, an invisible link.
    expect(rows[0]?.querySelector(".team")).toHaveClass("font-weight-bold");
    expect(rows[1]?.querySelector(".team")).not.toHaveClass("font-weight-bold");
    const link = within(rows[1] as HTMLElement).getByRole("button", {
      name: "VS",
    });
    expect(link).toHaveAttribute(
      "href",
      "/versus?clan1=1&team2=201-0-2-1.12.1&matchType=_1V1",
    );
    await user.click(link);
    expect(opened).toEqual(["clan1=1&team2=201-0-2-1.12.1&matchType=_1V1"]);
  });

  it("shows the URL's match type; only a selected one is remembered", async () => {
    const user = userEvent.setup();
    const { opened, settings, show } = setup();
    show(shown());

    expect(screen.getByLabelText("Type")).toHaveValue("_1V1");
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("all");
    await user.selectOptions(screen.getByLabelText("Type"), "_2V2");

    expect(opened).toEqual(["clan1=1&clan2=2&matchType=_2V2"]);
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("_2V2");
  });

  it("keeps the shown matches while another type loads, none after a failure", () => {
    const { show } = setup();
    show(shown());

    const other = "clan1=1&clan2=2";
    show(undefined, LOADING_STATUS.IN_PROGRESS, other);

    expect(screen.getByLabelText("Type")).toHaveValue("all");
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    // Its links still lead to the type it was loaded with.
    expect(screen.getByRole("button", { name: "VS" })).toHaveAttribute(
      "href",
      "/versus?clan1=1&team2=201-0-2-1.12.1&matchType=_1V1",
    );
    show(undefined, LOADING_STATUS.ERROR, other);
    expect(document.getElementById("matches-versus")).toBeNull();
    show(undefined, LOADING_STATUS.IN_PROGRESS);
    expect(document.getElementById("matches-versus")).toBeNull();
  });

  it("appends the next matches until a page isn't full", async () => {
    const user = userEvent.setup();
    const { requests, pages, show } = setup();
    const next = {
      ...MATCH,
      match: { ...MATCH.match, date: "2020-01-01T00:00:00Z" },
    };
    pages.push(
      Response.json({ navigation: {}, result: [next] }),
      Response.json({ navigation: {}, result: [] }),
    );
    show(shown());
    const more = screen.getByRole("button", { name: "More matches" });
    const rows = () => table("matches-versus").querySelectorAll("tbody tr");

    await user.click(more);
    await waitFor(() => {
      expect(rows()).toHaveLength(4);
    });
    expect(more).not.toHaveClass("d-none");
    await user.click(more);

    await waitFor(() => {
      expect(more).toHaveClass("d-none");
    });
    expect(rows()).toHaveLength(4);
    const request = (date: string) =>
      "/api/versus/matches?clan1=1&clan2=2&type=_1V1" +
      `&dateCursor=${date}T00%3A00%3A00Z&typeCursor=_1V1&mapCursor=1` +
      "&regionCursor=EU&discriminatorCursor=d";
    // Each page continues after the last shown match.
    expect(requests).toEqual([request("2020-01-02"), request("2020-01-01")]);
  });

  it("starts over with the first matches of a versus that is loaded again", async () => {
    const user = userEvent.setup();
    const { requests, pages, show } = setup();
    pages.push(Response.json({ navigation: {}, result: [MATCH] }));
    show(shown());
    const rows = () => table("matches-versus").querySelectorAll("tbody tr");
    await user.click(screen.getByRole("button", { name: "More matches" }));
    await waitFor(() => {
      expect(rows()).toHaveLength(4);
    });

    show(shown({ loadedAt: 1 }));

    expect(rows()).toHaveLength(2);
    expect(requests).toHaveLength(1);
  });

  it("keeps the shown matches if the next ones fail", async () => {
    const user = userEvent.setup();
    const { errors, show } = setup();
    show(shown());

    await user.click(screen.getByRole("button", { name: "More matches" }));

    expect(
      await screen.findByLabelText("Failed to load data"),
    ).toBeInTheDocument();
    expect(errors).toHaveLength(1);
    expect(table("matches-versus").querySelectorAll("tbody tr")).toHaveLength(
      2,
    );
    expect(
      screen.getByRole("button", { name: "More matches" }),
    ).not.toHaveClass("d-none");
  });
});
