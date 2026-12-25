import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { createApiClient } from "../../../core/api/client";
import type { AccountRole } from "../../../core/auth/auth";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import { LOADING_STATUS, TEAM_FORMAT } from "../../../core/domain/enums";
import type {
  LadderDistinctCharacter,
  LadderTeamMember,
} from "../../../core/queries/characters";
import type { RunRequest } from "../../../core/services/requests";
import {
  createGate,
  recordingRequests,
} from "../../../core/services/testing/fakes";
import type { LadderMatch } from "../../../core/queries/matches";
import type { CommonPersonalData } from "../../../core/queries/personal";
import type { LadderPlayerCharacterReport } from "../../../core/queries/reports";
import { CHART_MMR_TOOLTIP_LAYOUT } from "../../../core/settings/keys";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { MyAccountProvider } from "../../../ui/myAccount";
import { PatchesProvider } from "../../../ui/patches";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { CharacterActions, CharacterViewState } from "../actions";
import { CharacterFooter } from "./CharacterFooter";
import { CharacterLinksTab } from "./CharacterLinksTab";
import { CharacterMmrTab } from "./CharacterMmrTab";
import {
  CharacterOverlay,
  type CharacterOverlayProps,
} from "./CharacterOverlay";
import { CharacterLinkedTab, CharacterMatchesTab } from "./CharacterPanes";
import { CharacterReports } from "./CharacterReports";
import { CharacterTitle } from "./CharacterTitle";
import type { CharacterTabProps } from "./tabProps";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

/** The used part of a Chart.js configuration. */
interface FakeChartConfiguration {
  readonly data: { readonly datasets: readonly { readonly label: string }[] };
  readonly options: {
    readonly plugins: {
      readonly tooltip: { readonly external: (context: unknown) => void };
    };
  };
}

/** Records its configuration; the test DOM has no canvas to draw on. */
class FakeChart {
  static last: FakeChart | undefined;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly config: FakeChartConfiguration,
  ) {
    FakeChart.last = this;
  }

  update() {
    // Nothing is drawn.
  }

  destroy() {
    // Nothing is drawn.
  }

  datasetLabels() {
    return this.config.data.datasets.map((dataset) => dataset.label);
  }

  /** Shows the tooltip of a row's points, in the order of the datasets. */
  hover(dataIndex: number) {
    const labels = this.datasetLabels();
    const tooltip = {
      opacity: 1,
      caretX: 0,
      caretY: 0,
      title: ["Date"],
      body: labels.map((label) => ({ lines: [label] })),
      labelColors: [],
      dataPoints: labels.map((_, datasetIndex) => ({
        datasetIndex,
        dataIndex,
      })),
    };
    act(() => {
      this.config.options.plugins.tooltip.external({ chart: this, tooltip });
    });
  }
}

vi.mock("../../../ui/chart/loadChartJs", () => ({
  loadChartJs: () => Promise.resolve(FakeChart),
  preloadChartJs: () => undefined,
}));

/** Reports every element as laid out. */
class FakeResizeObserver {
  constructor(readonly callback: ResizeObserverCallback) {}

  observe() {
    const entry = { contentRect: { width: 100, height: 100 } };
    this.callback([entry as ResizeObserverEntry], this);
  }

  unobserve() {
    // Nothing to stop.
  }

  disconnect() {
    // Nothing to stop.
  }
}

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  disconnected = false;

  constructor(readonly callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe() {
    // The test intersects explicitly.
  }

  disconnect() {
    this.disconnected = true;
  }
}

/** Brings the infinite scroll indicator into view once it's observed. */
async function scrollToIndicator() {
  const observed = () =>
    FakeIntersectionObserver.instances.filter((o) => !o.disconnected);
  await vi.waitFor(() => {
    expect(observed()).not.toEqual([]);
  });
  // The hook only reads isIntersecting.
  const entry = {
    isIntersecting: true,
  } satisfies Partial<IntersectionObserverEntry>;
  act(() => {
    for (const observer of observed())
      observer.callback(
        [entry as IntersectionObserverEntry],
        observer as unknown as IntersectionObserver,
      );
  });
}

function character(
  id: number,
  overrides: Partial<LadderDistinctCharacter["members"]> = {},
): LadderDistinctCharacter {
  return {
    currentStats: { rating: 4000, gamesPlayed: 10 },
    previousStats: {},
    leagueMax: 5,
    ratingMax: 4100,
    totalGamesPlayed: 100,
    members: {
      character: {
        id,
        accountId: 3,
        battlenetId: 11,
        realm: 2,
        region: "EU",
        name: `Name${String(id)}#123`,
      },
      account: { id: 3, partition: "GLOBAL", battleTag: "Tag#456" },
      ...overrides,
    },
  };
}

function team(rating: number) {
  return {
    id: rating,
    rating,
    wins: 1,
    losses: 1,
    ties: 0,
    divisionId: 1,
    queueType: 201,
    league: { type: 0, queueType: 201, teamType: 0 },
    legacyId: "2.11.1",
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    lastPlayed: "2020-01-01T00:00:00Z",
    members: [character(7).members],
  };
}

function match(map: string): LadderMatch {
  const date = "2020-01-01T00:00:00Z";
  return {
    map: { id: 1, name: map },
    match: {
      date,
      discriminator: "1",
      duration: 600,
      mapId: 1,
      region: "EU",
      type: "_1V1",
      updated: date,
    },
    participants: [
      { participant: { decision: "WIN", matchId: 1, playerCharacterId: 7 } },
    ],
  };
}

const REPORT: LadderPlayerCharacterReport = {
  member: character(7).members,
  report: {
    id: 1,
    playerCharacterId: 7,
    type: "CHEATER",
    status: null,
    restrictions: false,
    archived: false,
    statusChangeDateTime: "2020-01-01T00:00:00Z",
  },
  evidence: [
    {
      evidence: {
        id: 10,
        playerCharacterReportId: 1,
        description: "Map hack",
        archived: false,
        created: "2020-01-01T00:00:00Z",
        statusChangeDateTime: "2020-01-01T00:00:00Z",
      },
      reporterAccount: { id: 4, partition: "GLOBAL", battleTag: "Rep#1" },
      votes: [
        {
          vote: {
            evidenceId: 10,
            evidenceCreated: "2020-01-01T00:00:00Z",
            voterAccountId: 2,
            vote: true,
            updated: "2020-01-02T00:00:00Z",
          },
        },
      ],
    },
  ],
};

const SEASONS = [2, 1].map((id) => ({
  region: "EU",
  pulseSeasonId: id,
  battlenetId: id,
  year: 2020,
  number: id,
  start: `2020-0${String(id)}-01`,
  end: `2020-0${String(id + 1)}-01`,
}));

/** The view was opened after everything was loaded. */
const LATER = Date.now() + 3_600_000;

const REPLAY_STATS = {
  playerCharacterId: 7,
  type: "REPLAY_STATS",
  relativeUrl: "/player/1",
  absoluteUrl: "https://sc2replaystats.com/player/1",
} as const;

let requests: string[];
// The signed-in account; null if signed out.
let accountData: CommonPersonalData | null;
// Responses replacing the default ones, by path.
let responses: Map<string, () => Response | Promise<Response>>;

beforeEach(() => {
  requests = [];
  responses = new Map();
  accountData = null;
  FakeIntersectionObserver.instances = [];
  FakeChart.last = undefined;
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

function signedIn(
  accountId: number,
  followingAccountIds: readonly number[] = [],
): CommonPersonalData {
  return {
    account: { id: accountId, partition: "GLOBAL", battleTag: "Me#1" },
    roles: ["USER"],
    characters: [],
    accountFollowings: followingAccountIds.map((followingAccountId) => ({
      accountId,
      followingAccountId,
    })),
    followingCharacters: [],
  };
}
afterEach(() => {
  vi.unstubAllGlobals();
});

// Answers by path; records requests with their query.
function respond(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  requests.push(url.pathname + url.search);
  const response = responses.get(url.pathname);
  if (response !== undefined) return response();
  switch (url.pathname) {
    case "/api/seasons":
      return Response.json(SEASONS);
    case "/api/entities":
      return Response.json({
        proPlayers: [
          {
            proPlayer: {
              nickname: "Serral",
              name: "Joona",
              country: "FI",
              earnings: 1000,
            },
            proTeam: { name: "ENCE" },
            links: [
              {
                type: "LIQUIPEDIA",
                url: "https://liquipedia.net/starcraft2/Serral",
                proPlayerId: 1,
                updated: "2020-01-01T00:00:00Z",
              },
            ],
          },
        ],
      });
    case "/api/character-links":
      return Response.json([{ playerCharacterId: 7, links: [REPLAY_STATS] }]);
    case "/api/account/3/linked/external/account":
      return new Response(null, { status: 404 });
    case "/api/characters":
      return Response.json([character(7), character(8)]);
    case "/api/character-teams":
    case "/api/team-histories":
    case "/api/team-history-summaries":
    case "/api/teams":
      return Response.json([]);
    case "/api/character-matches":
      return Response.json({
        result: [],
        navigation: { after: url.searchParams.has("after") ? null : "p2" },
      });
    default:
      return new Response(null, { status: 500 });
  }
}

function config(roles: AccountRole[] = []): RuntimeConfig {
  return testRuntimeConfig({ roles });
}

interface ViewProps extends CharacterTabProps {
  member: LadderTeamMember;
  actions: CharacterActions;
  runRequest: RunRequest;
}

const PRO = character(7, { proId: 1, proNickname: "Serral" });

/** The character without reports. */
const REPORTS = {
  reports: [],
  reportsFailed: false,
  reportsExpanded: false,
  onToggleReports: () => undefined,
};

const shownReports = ({ runRequest }: ViewProps) => ({
  reports: [REPORT],
  expanded: true,
  runRequest,
});

function renderView(
  view: (props: ViewProps) => ReactNode,
  member: LadderTeamMember = PRO.members,
  roles: AccountRole[] = [],
  initSettings: (settings: SettingsStore) => void = () => undefined,
) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: async (request) => respond(request),
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const initialAccount = accountData;
  const settings = new SettingsStore(new MemoryStorage());
  initSettings(settings);
  const store = createStore<CharacterViewState>(() => ({
    mmrQueue: TEAM_FORMAT._1V1,
    reopened: 0,
  }));
  const actions: CharacterActions = {
    getState: store.getState,
    subscribe: store.subscribe,
    open: vi.fn(),
    shownCharacter: () => null,
    changeMmrQueue: (mmrQueue) => {
      store.setState({ mmrQueue });
    },
  };
  const pane = (shown: (props: ViewProps) => ReactNode) => (
    <section className="tab-pane">
      {shown({
        member,
        status: LOADING_STATUS.COMPLETE,
        openedAt: 1,
        actions,
        runRequest: recordingRequests(requests).run,
      })}
    </section>
  );
  const result = render(pane(view), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={config(roles)}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={client}>
            <SettingsProvider store={settings}>
              <MyAccountProvider initialData={initialAccount}>
                <EntityBufferProvider buffer={createEntityBuffer(() => 0)}>
                  <PatchesProvider
                    query={{
                      queryKey: ["patches"],
                      queryFn: () => Promise.resolve([]),
                    }}
                  >
                    {children}
                  </PatchesProvider>
                </EntityBufferProvider>
              </MyAccountProvider>
            </SettingsProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </RuntimeConfigProvider>
    ),
  });
  const show = (next: (props: ViewProps) => ReactNode) => {
    result.rerender(pane(next));
  };
  const activate = () => {
    act(() => {
      result.container.querySelector(".tab-pane")?.classList.add("active");
    });
  };
  return { show, activate };
}

describe("CharacterTitle", () => {
  it("shows the region, name, in-game name and pro flag", () => {
    renderView(
      (props) => <CharacterTitle {...props} {...REPORTS} />,
      character(7, {
        clan: { id: 5, tag: "AURA", region: "EU", name: "Aura" },
      }).members,
    );

    expect(screen.getByRole("img", { name: "eu" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AURA" })).toHaveAttribute(
      "href",
      "/group?clanId=5",
    );
    expect(document.getElementById("player-info-title-name")).toHaveTextContent(
      "Name7",
    );
    expect(
      document.getElementById("player-info-title-name-additional"),
    ).toHaveTextContent("#123");
  });
});

describe("CharacterReports", () => {
  it("shows the evidence, its votes and statuses", () => {
    renderView((c) => <CharacterReports {...shownReports(c)} />);

    expect(screen.getByText("Map hack")).toBeInTheDocument();
    expect(screen.getByText("Rep#1")).toBeInTheDocument();
    expect(screen.getAllByText("Undecided")).toHaveLength(2);
    const votes = document.querySelectorAll(".vote");
    expect([...votes].map((vote) => vote.textContent)).toEqual(["1", "0"]);
    // Only moderators vote.
    expect(screen.queryByRole("button", { name: "1" })).toBeNull();
  });

  it("highlights the signed-in account's own vote", () => {
    accountData = signedIn(2);
    renderView((c) => <CharacterReports {...shownReports(c)} />);

    expect(document.querySelector('.vote[data-vote="true"]')).toHaveClass(
      "bg-success",
    );
    expect(document.querySelector('.vote[data-vote="false"]')).toHaveClass(
      "text-danger",
    );
  });

  it("lets moderators vote", async () => {
    const user = userEvent.setup();
    responses.set("/api/character/report/vote/10/false", () =>
      Response.json([]),
    );
    renderView((c) => <CharacterReports {...shownReports(c)} />, PRO.members, [
      "MODERATOR",
    ]);

    await user.click(screen.getByRole("button", { name: "0" }));

    await vi.waitFor(() => {
      expect(requests).toEqual([
        "begin",
        "/api/character/report/vote/10/false",
        "success",
      ]);
    });
  });
});

describe("CharacterFooter", () => {
  const footerActions = {
    onReport: vi.fn(),
    onReveal: vi.fn(),
    onClose: vi.fn(),
  };

  it("opens the report and reveal dialogs and closes the view", async () => {
    const user = userEvent.setup();
    renderView(
      (c) => <CharacterFooter {...c} {...footerActions} />,
      PRO.members,
      ["REVEALER"],
    );

    await user.click(screen.getByRole("button", { name: "Report" }));
    await user.click(screen.getByRole("button", { name: "Reveal" }));
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(footerActions.onReport).toHaveBeenCalledOnce();
    expect(footerActions.onReveal).toHaveBeenCalledOnce();
    expect(footerActions.onClose).toHaveBeenCalledOnce();
  });

  it("hides follow controls when signed out", () => {
    renderView((c) => <CharacterFooter {...c} {...footerActions} />);

    expect(
      screen.getByRole("button", { name: "Follow", hidden: true }),
    ).toHaveClass("d-none");
    expect(
      screen.getByRole("button", { name: "Unfollow", hidden: true }),
    ).toHaveClass("d-none");
  });

  it.each([
    ["Follow", [4], [3, 4], "Unfollow"],
    ["Unfollow", [3, 4], [4], "Follow"],
  ] as const)(
    "%s changes the followed accounts, then reloads the account",
    async (name, before, after, nextName) => {
      const user = userEvent.setup();
      accountData = signedIn(1, before);
      responses.set(
        "/api/my/following/3",
        () => new Response(null, { status: 200 }),
      );
      responses.set("/api/my/common", () => Response.json(signedIn(1, after)));
      renderView((c) => <CharacterFooter {...c} {...footerActions} />);

      await user.click(screen.getByRole("button", { name }));

      await vi.waitFor(() => {
        expect(requests).toEqual([
          "begin",
          "/api/my/following/3",
          "/api/my/common",
          "success",
        ]);
      });
      expect(screen.getByRole("button", { name: nextName })).not.toHaveClass(
        "d-none",
      );
      expect(screen.getByRole("button", { name, hidden: true })).toHaveClass(
        "d-none",
      );
    },
  );

  it("links the pro player's group", () => {
    renderView((c) => <CharacterFooter {...c} {...footerActions} />);

    expect(screen.getByRole("button", { name: "Group" })).toHaveAttribute(
      "href",
      "/group?proPlayerId=1",
    );
  });

  it.each([
    [[], false],
    [["REVEALER"], true],
  ] as const)("shows the reveal button for roles %j: %s", (roles, shown) => {
    renderView(
      (c) => <CharacterFooter {...c} {...footerActions} />,
      PRO.members,
      [...roles],
    );

    expect(screen.queryByRole("button", { name: "Reveal" }) !== null).toBe(
      shown,
    );
  });
});

describe("CharacterLinksTab", () => {
  it("loads the links when the tab is shown", async () => {
    const { activate } = renderView((c) => <CharacterLinksTab {...c} />);
    expect(requests).toEqual([]);

    activate();

    expect(await screen.findByText("Joona")).toBeInTheDocument();
    expect(screen.getByText("ENCE")).toBeInTheDocument();
    expect(screen.getByText("$1,000")).toBeInTheDocument();
    expect(document.getElementById("link-liquipedia")).toHaveAttribute(
      "href",
      "https://liquipedia.net/starcraft2/Serral",
    );
    expect(document.getElementById("link-sc2arcade")).toHaveAttribute(
      "href",
      "https://sc2arcade.com/profile/2/2/11/lobbies-history",
    );
    expect(
      await screen.findByRole("link", { name: "SC2Replaystats" }),
    ).toHaveAttribute(
      "href",
      "https://sc2replaystats.com/player/1?tab=replays",
    );
    expect(screen.getByRole("button", { name: "Tag#456" })).toBeInTheDocument();
    expect(requests.sort()).toEqual([
      "/api/account/3/linked/external/account",
      "/api/character-links?characterId=7",
      "/api/entities?proPlayerId=1",
    ]);
  });

  it("shows the resolved links of a partial failure and marks the error", async () => {
    // The server answers 500 with the links of the services that answered.
    responses.set("/api/character-links", () =>
      Response.json(
        [
          {
            playerCharacterId: 7,
            links: [REPLAY_STATS],
            failedTypes: ["BATTLE_NET"],
          },
        ],
        { status: 500 },
      ),
    );
    const { activate } = renderView((c) => <CharacterLinksTab {...c} />);
    activate();

    expect(
      await screen.findByRole("link", { name: "SC2Replaystats" }),
    ).toHaveAttribute(
      "href",
      "https://sc2replaystats.com/player/1?tab=replays",
    );
    expect(document.getElementById("additional-link-loading")).toHaveClass(
      "loading-error",
    );
    expect(document.getElementById("link-sc2-battle-net")).toBeNull();
  });

  it.each([
    [1234, "serral#1234"],
    [null, "serral"],
  ])(
    "shows the linked Discord account, discriminator %j",
    async (discriminator, text) => {
      responses.set("/api/account/3/linked/external/account", () =>
        Response.json({ DISCORD: { name: "serral", discriminator } }),
      );
      const { activate } = renderView((c) => <CharacterLinksTab {...c} />);
      expect(document.getElementById("link-discord-connection")).toBeNull();

      activate();

      expect(await screen.findByRole("button", { name: text })).toBeVisible();
      expect(document.getElementById("linked-external-accounts")).toHaveClass(
        "loading-complete",
      );
      expect(
        document.getElementById("link-discord-connection"),
      ).toContainElement(screen.getByRole("img", { name: "Discord" }));
    },
  );

  it("marks pro player info that failed to load, also again", async () => {
    const failed = () => new Response(null, { status: 500 });
    const { activate, show } = renderView((c) => <CharacterLinksTab {...c} />);
    activate();
    await screen.findByText("Joona");
    expect(screen.queryByLabelText("Failed to load data")).toBeNull();
    responses.set("/api/entities", failed);

    show((c) => <CharacterLinksTab key="reopened" {...c} openedAt={LATER} />);

    expect(
      await screen.findByLabelText("Failed to load data"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Joona")).toBeNull();
  });

  it("hides the links and accounts that fail to load again", async () => {
    responses.set("/api/account/3/linked/external/account", () =>
      Response.json({ DISCORD: { name: "serral" } }),
    );
    const { activate, show } = renderView((c) => <CharacterLinksTab {...c} />);
    activate();
    await screen.findByRole("link", { name: "SC2Replaystats" });
    await screen.findByRole("button", { name: "serral" });
    for (const path of [
      "/api/character-links",
      "/api/account/3/linked/external/account",
    ])
      responses.set(path, () => new Response(null, { status: 500 }));

    show((c) => <CharacterLinksTab key="reopened" {...c} openedAt={LATER} />);

    await vi.waitFor(() => {
      for (const id of ["additional-link-loading", "linked-external-accounts"])
        expect(document.getElementById(id)).toHaveClass("loading-error");
    });
    expect(screen.queryByRole("link", { name: "SC2Replaystats" })).toBeNull();
    expect(screen.queryByRole("button", { name: "serral" })).toBeNull();
  });

  it("hides fake BattleTags", () => {
    const { activate } = renderView(
      (c) => <CharacterLinksTab {...c} />,
      character(7, {
        account: { id: 3, partition: "GLOBAL", battleTag: "f#123" },
      }).members,
    );
    activate();

    expect(document.getElementById("link-battletag")).toBeNull();
  });
});

describe("character tab panes", () => {
  it("marks the shown character among the linked ones", async () => {
    const { activate } = renderView((c) => <CharacterLinkedTab {...c} />);
    activate();

    const table = await screen.findByRole("table");
    await within(table).findByText("Name8");
    expect(requests).toEqual(["/api/characters?proPlayerId=1"]);
    const activeRow = table.querySelector("tr.active");
    expect(activeRow).not.toBeNull();
    expect(activeRow).toHaveTextContent("Name7");
  });

  it("shows only the error if the linked characters fail to load again", async () => {
    const { activate, show } = renderView((c) => <CharacterLinkedTab {...c} />);
    activate();
    await screen.findByText("Name8");
    responses.set("/api/characters", () => new Response(null, { status: 500 }));

    show((c) => <CharacterLinkedTab key="reopened" {...c} openedAt={LATER} />);

    expect(
      await screen.findByLabelText("Failed to load data"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Name8")).toBeNull();
  });

  it("loads match pages while the indicator is in view, again for another type", async () => {
    const user = userEvent.setup();
    const { activate } = renderView((c) => <CharacterMatchesTab {...c} />);
    activate();

    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toEqual(["/api/character-matches?characterId=7"]);
    });
    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toEqual([
        "/api/character-matches?characterId=7",
        "/api/character-matches?characterId=7&after=p2",
      ]);
    });

    const typeSelect = screen.getByLabelText("Type");
    await user.selectOptions(typeSelect, "_1V1");
    // Nothing is shown yet: the pages start over, the controls stay.
    expect(screen.getByLabelText("Type")).toBe(typeSelect);
    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toContain(
        "/api/character-matches?characterId=7&type=_1V1",
      );
    });
  });

  it("keeps the shown matches while another type loads", async () => {
    const user = userEvent.setup();
    const matchesOn = (map: string) => () =>
      Response.json({ result: [match(map)], navigation: {} });
    responses.set("/api/character-matches", matchesOn("Old map"));
    const { activate } = renderView((c) => <CharacterMatchesTab {...c} />);
    activate();
    await scrollToIndicator();
    expect(await screen.findByText("Old map")).toBeInTheDocument();
    const gate = createGate();
    responses.set("/api/character-matches", async () => {
      await gate.opened;
      return matchesOn("New map")();
    });

    // Loads without scrolling to the indicator.
    await user.selectOptions(screen.getByLabelText("Type"), "_1V1");

    await vi.waitFor(() => {
      expect(requests).toContain(
        "/api/character-matches?characterId=7&type=_1V1",
      );
    });
    expect(screen.getByText("Old map")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText("New map")).toBeInTheDocument();
    expect(screen.queryByText("Old map")).toBeNull();
    expect(screen.queryByLabelText("Loading...")).toBeNull();
  });

  it("loads the MMR history of every race once per open, when the tab is shown", async () => {
    const user = userEvent.setup();
    const tab = (openedAt: number) => (props: ViewProps) => (
      <CharacterMmrTab key={openedAt} {...props} openedAt={openedAt} />
    );
    const { activate, show } = renderView(tab(1));
    const histories = () =>
      requests
        .filter((request) => request.startsWith("/api/team-histories?"))
        .map((request) =>
          new URLSearchParams(request.split("?")[1]).getAll("teamLegacyUid"),
        );
    const races = [1, 2, 3, 4].map((race) => `201-0-2-2.11.${String(race)}`);
    const random = ["202-1-2-2.11."];
    const filters = () => document.getElementById("mmr-history-filters");
    expect(requests).toEqual([]);

    activate();
    await vi.waitFor(() => {
      expect(histories()).toEqual([races]);
    });

    const format = screen.getByLabelText("Team format");
    await user.selectOptions(format, "2V2");
    await vi.waitFor(() => {
      expect(filters()).toHaveTextContent("(2V2, 0 entries)");
    });
    await user.selectOptions(format, "1V1");
    await vi.waitFor(() => {
      expect(filters()).toHaveTextContent("(1V1, 0 entries)");
    });
    expect(histories()).toEqual([races, random]);

    show(tab(Date.now() + 1));
    await vi.waitFor(() => {
      expect(histories()).toEqual([races, random, races]);
    });
  });

  it.each(["horizontal", "vertical"] as const)(
    "shows the races of the MMR chart in their order, as icons in the %s tooltip",
    async (layout) => {
      vi.stubGlobal("ResizeObserver", FakeResizeObserver);
      responses.set("/api/team-histories", () =>
        Response.json(
          [4, 3, 2, 1].map((race) => ({
            staticData: { LEGACY_UID: `201-0-2-2.11.${String(race)}` },
            history: { TIMESTAMP: [1588291200], RATING: [race * 1000] },
          })),
        ),
      );
      const { activate } = renderView(
        (props) => <CharacterMmrTab {...props} />,
        PRO.members,
        [],
        (settings) => {
          settings.set(CHART_MMR_TOOLTIP_LAYOUT, layout);
        },
      );
      activate();
      const races = ["terran", "protoss", "zerg", "random"];
      await vi.waitFor(() => {
        expect(FakeChart.last?.datasetLabels()).toEqual(races);
      });

      FakeChart.last?.hover(0);

      const tooltip = document.getElementById("chartjs-tooltip-mmr");
      if (tooltip === null) throw new Error("No tooltip");
      expect(
        within(tooltip)
          .getAllByRole("img")
          .map((icon) => icon.getAttribute("alt")),
      ).toEqual(races);
      expect(within(tooltip).queryByText("terran")).toBeNull();
    },
  );
});

describe("CharacterOverlay", () => {
  const overlay =
    (
      shown: Pick<
        CharacterOverlayProps,
        "characterId" | "character" | "status" | "tab"
      >,
    ) =>
    ({ actions, runRequest }: ViewProps) => (
      <CharacterOverlay
        {...shown}
        actions={actions}
        runRequest={runRequest}
        tabHref={(tab) => `/${tab}`}
        onClose={() => undefined}
        onBack={() => undefined}
        onReport={() => undefined}
        onReveal={() => undefined}
      />
    );
  const loaded = (id: number, tab?: string) =>
    overlay({
      characterId: String(id),
      character: character(id),
      status: LOADING_STATUS.COMPLETE,
      tab,
    });
  const reportList = () => document.getElementById("character-reports");

  it("shows the reports of the linked characters with the report flag", async () => {
    const user = userEvent.setup();
    responses.set("/api/character/report/list/7,8", () =>
      Response.json([REPORT]),
    );
    renderView(loaded(7));
    expect(reportList()).toHaveClass("d-none");
    expect(screen.queryByRole("button", { name: "REPORTED" })).toBeNull();

    const flag = await screen.findByRole("button", { name: "REPORTED" });
    expect(requests).toContain("/api/characters?accountId=3");
    expect(reportList()).not.toHaveClass("d-none");
    expect(reportList()).not.toHaveClass("show");

    await user.click(flag);
    // After Bootstrap's transition.
    expect(reportList()).toHaveClass("collapsing");
    await vi.waitFor(() => {
      expect(reportList()).toHaveClass("show");
    });
    expect(flag).toHaveAttribute("aria-expanded", "true");
  });

  it("flags confirmed reports of other types as just reported", async () => {
    responses.set("/api/character/report/list/7,8", () =>
      Response.json([
        {
          ...REPORT,
          report: {
            ...REPORT.report,
            type: "GRIEFER",
            status: true,
            restrictions: true,
          },
        },
      ]),
    );
    renderView(loaded(7));

    expect(
      await screen.findByRole("button", { name: "REPORTED" }),
    ).toHaveAttribute(
      "title",
      "This player or one of their linked characters has a confirmed report.",
    );
  });

  it.each(["/api/character/report/list/7,8", "/api/characters"])(
    "marks failed reports in the title if %s fails",
    async (path) => {
      responses.set(path, () => new Response(null, { status: 500 }));
      renderView(loaded(7));

      expect(await screen.findByText("reports failed")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "REPORTED" })).toBeNull();
      expect(reportList()).toHaveClass("d-none");
    },
  );

  it("replaces the report flag if the reports fail to load again", async () => {
    responses.set("/api/character/report/list/7,8", () =>
      Response.json([REPORT]),
    );
    const { show } = renderView(loaded(7));
    await screen.findByRole("button", { name: "REPORTED" });
    expect(screen.queryByText("reports failed")).toBeNull();
    show(() => null);
    responses.set(
      "/api/character/report/list/7,8",
      () => new Response(null, { status: 500 }),
    );
    // Every open is later than the last one's data.
    await new Promise((resolve) => setTimeout(resolve, 5));

    show(loaded(7));

    expect(await screen.findByText("reports failed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "REPORTED" })).toBeNull();
  });

  it("starts empty with another character, its tab shows the request", async () => {
    const tab = "player-stats-matches";
    responses.set("/api/character/report/list/7,8", () =>
      Response.json([REPORT]),
    );
    const { show } = renderView(loaded(7, tab));
    await screen.findByRole("button", { name: "REPORTED" });
    const pane = () => {
      const element = document.getElementById(tab);
      if (element === null) throw new Error("No matches tab");
      return within(element);
    };
    const report = () => screen.getByRole("button", { name: "Report" });
    expect(report()).toBeEnabled();

    const other = { characterId: "8", character: undefined, tab };
    show(overlay({ ...other, status: LOADING_STATUS.IN_PROGRESS }));
    expect(screen.queryByText("Name7")).toBeNull();
    expect(screen.queryByRole("button", { name: "REPORTED" })).toBeNull();
    expect(report()).toBeDisabled();
    expect(pane().getByLabelText("Loading...")).toBeInTheDocument();

    show(overlay({ ...other, status: LOADING_STATUS.ERROR }));
    expect(pane().getByLabelText("Failed to load data")).toBeInTheDocument();

    show(loaded(8, tab));
    expect(document.getElementById("player-info-title-name")).toHaveTextContent(
      "Name8",
    );
  });

  it("keeps the shown teams while another season loads, the season for other characters", async () => {
    const user = userEvent.setup();
    const tab = "player-stats-history";
    responses.set("/api/character-teams", () => Response.json([team(1234)]));
    const { show } = renderView(loaded(7, tab));
    const season = () => screen.getByRole("combobox", { name: "Season" });
    await screen.findByText("1234");
    expect(requests).toContain("/api/character-teams?characterId=7&season=2");
    const gate = createGate();
    responses.set("/api/character-teams", async () => {
      await gate.opened;
      return Response.json([team(4321)]);
    });

    await user.selectOptions(season(), "1");

    await vi.waitFor(() => {
      expect(requests).toContain("/api/character-teams?characterId=7&season=1");
    });
    expect(screen.getByText("1234")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText("4321")).toBeInTheDocument();
    expect(screen.queryByText("1234")).toBeNull();

    show(loaded(8, tab));
    expect(screen.queryByText("4321")).toBeNull();
    expect(season()).toHaveValue("1");
    await vi.waitFor(() => {
      expect(requests).toContain("/api/character-teams?characterId=8&season=1");
    });
  });
});
