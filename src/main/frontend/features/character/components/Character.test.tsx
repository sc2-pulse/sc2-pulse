import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { createApiClient } from "../../../core/api/client";
import type { AccountRole } from "../../../core/auth/auth";
import { createMyAccount } from "../../../core/auth/myAccount";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import type { RuntimeConfig } from "../../../core/config/runtimeConfig";
import { LOADING_STATUS, TEAM_FORMAT } from "../../../core/domain/enums";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import type { CommonPersonalData } from "../../../core/queries/personal";
import type { LadderPlayerCharacterReport } from "../../../core/queries/reports";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { MyAccountProvider } from "../../../ui/myAccount";
import { PatchesProvider } from "../../../ui/patches";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { type CharacterController, type CharacterState } from "../controller";
import { CharacterFooter } from "./CharacterFooter";
import { CharacterLinksTab } from "./CharacterLinksTab";
import { CharacterMmrTab } from "./CharacterMmrTab";
import {
  CharacterLinkedTab,
  CharacterMatchesTab,
  CharacterTeamsTab,
} from "./CharacterPanes";
import { CharacterReports } from "./CharacterReports";
import { CharacterTitle } from "./CharacterTitle";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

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
let responses: Map<string, () => Response>;

beforeEach(() => {
  requests = [];
  responses = new Map();
  accountData = null;
  FakeIntersectionObserver.instances = [];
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
function respond(request: Request): Response {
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

const SHOWN_STATE: CharacterState = {
  shown: {
    character: character(7, { proId: 1, proNickname: "Serral" }),
    openId: 1,
    loadedAt: 0,
  },
  reports: { status: LOADING_STATUS.COMPLETE, reports: [] },
  reportsExpanded: false,
  mmrQueue: TEAM_FORMAT._1V1,
  missingId: null,
};

function renderView(
  view: (controller: CharacterController) => ReactNode,
  state: Partial<CharacterState> = {},
  roles: AccountRole[] = [],
) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => Promise.resolve(respond(request)),
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const settings = new SettingsStore(new MemoryStorage());
  const store = createStore<CharacterState>(() => ({
    ...SHOWN_STATE,
    ...state,
  }));
  const controller: CharacterController = {
    open: vi.fn(() => Promise.resolve()),
    showUrl: vi.fn(() => Promise.resolve()),
    getState: store.getState,
    subscribe: store.subscribe,
    toggleReports: vi.fn(),
    follow: vi.fn(() => Promise.resolve()),
    unfollow: vi.fn(() => Promise.resolve()),
    vote: vi.fn(() => Promise.resolve()),
    updateEvidenceVotes: vi.fn(),
    changeMmrQueue: (mmrQueue) => {
      store.setState({ mmrQueue });
    },
    head: () => null,
    isMissing: () => false,
  };
  const result = render(
    <section className="tab-pane">{view(controller)}</section>,
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <RuntimeConfigProvider config={config(roles)}>
          <QueryClientProvider client={queryClient}>
            <ApiClientProvider client={client}>
              <SettingsProvider store={settings}>
                <MyAccountProvider
                  account={createMyAccount(client, accountData)}
                >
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
    },
  );
  const setState = (changes: Partial<CharacterState>) => {
    act(() => {
      store.setState(changes);
    });
  };
  const activate = () => {
    act(() => {
      result.container.querySelector(".tab-pane")?.classList.add("active");
    });
  };
  return { controller, setState, activate };
}

describe("CharacterTitle", () => {
  it("shows the region, name, in-game name and pro flag", () => {
    renderView((controller) => <CharacterTitle controller={controller} />, {
      shown: {
        character: character(7, {
          clan: { id: 5, tag: "AURA", region: "EU", name: "Aura" },
        }),
        openId: 1,
        loadedAt: 0,
      },
    });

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

  it("toggles the collapsed reports with the report flag", async () => {
    const user = userEvent.setup();
    const { controller, setState } = renderView((c) => (
      <>
        <CharacterTitle controller={c} />
        <CharacterReports controller={c} />
      </>
    ));
    expect(document.getElementById("character-reports")).toHaveClass("d-none");
    expect(screen.queryByRole("button", { name: "REPORTED" })).toBeNull();

    setState({
      reports: { status: LOADING_STATUS.COMPLETE, reports: [REPORT] },
    });
    await user.click(screen.getByRole("button", { name: "REPORTED" }));
    expect(controller.toggleReports).toHaveBeenCalledOnce();
    expect(document.getElementById("character-reports")).not.toHaveClass(
      "d-none",
    );
    expect(document.getElementById("character-reports")).not.toHaveClass(
      "show",
    );

    setState({ reportsExpanded: true });
    // After Bootstrap's transition.
    expect(document.getElementById("character-reports")).toHaveClass(
      "collapsing",
    );
    await vi.waitFor(() => {
      expect(document.getElementById("character-reports")).toHaveClass("show");
    });
    expect(screen.getByRole("button", { name: "REPORTED" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});

describe("CharacterReports", () => {
  const reportsState = {
    reports: { status: LOADING_STATUS.COMPLETE, reports: [REPORT] },
    reportsExpanded: true,
  };

  it("shows the evidence, its votes and statuses", () => {
    renderView((c) => <CharacterReports controller={c} />, reportsState);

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
    renderView((c) => <CharacterReports controller={c} />, reportsState);

    expect(document.querySelector('.vote[data-vote="true"]')).toHaveClass(
      "bg-success",
    );
    expect(document.querySelector('.vote[data-vote="false"]')).toHaveClass(
      "text-danger",
    );
  });

  it("lets moderators vote", async () => {
    const user = userEvent.setup();
    const { controller } = renderView(
      (c) => <CharacterReports controller={c} />,
      reportsState,
      ["MODERATOR"],
    );

    await user.click(screen.getByRole("button", { name: "0" }));

    expect(controller.vote).toHaveBeenCalledWith(10, false);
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
      (c) => <CharacterFooter controller={c} {...footerActions} />,
      {},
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
    renderView((c) => <CharacterFooter controller={c} {...footerActions} />);

    expect(
      screen.getByRole("button", { name: "Follow", hidden: true }),
    ).toHaveClass("d-none");
    expect(
      screen.getByRole("button", { name: "Unfollow", hidden: true }),
    ).toHaveClass("d-none");
  });

  it("follows an unfollowed character", async () => {
    const user = userEvent.setup();
    accountData = signedIn(1, [4]);
    const { controller } = renderView((c) => (
      <CharacterFooter controller={c} {...footerActions} />
    ));

    await user.click(screen.getByRole("button", { name: "Follow" }));

    expect(controller.follow).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Unfollow", hidden: true }),
    ).toHaveClass("d-none");
  });

  it("links the pro player's group", () => {
    renderView((c) => <CharacterFooter controller={c} {...footerActions} />);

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
      (c) => <CharacterFooter controller={c} {...footerActions} />,
      {},
      [...roles],
    );

    expect(screen.queryByRole("button", { name: "Reveal" }) !== null).toBe(
      shown,
    );
  });
});

describe("CharacterLinksTab", () => {
  it("loads the links when the tab is shown", async () => {
    const { activate } = renderView((c) => (
      <CharacterLinksTab controller={c} />
    ));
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
    const { activate } = renderView((c) => (
      <CharacterLinksTab controller={c} />
    ));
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
      const { activate } = renderView((c) => (
        <CharacterLinksTab controller={c} />
      ));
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

  it("hides fake BattleTags", () => {
    const { activate } = renderView(
      (c) => <CharacterLinksTab controller={c} />,
      {
        shown: {
          character: character(7, {
            account: { id: 3, partition: "GLOBAL", battleTag: "f#123" },
          }),
          openId: 1,
          loadedAt: 0,
        },
      },
    );
    activate();

    expect(document.getElementById("link-battletag")).toBeNull();
  });
});

describe("character tab panes", () => {
  it("loads the teams of the selected season when the tab is shown", async () => {
    const user = userEvent.setup();
    const { activate } = renderView((c) => (
      <CharacterTeamsTab controller={c} />
    ));
    const select = await screen.findByRole("combobox", { name: "Season" });
    await screen.findAllByRole("option");
    activate();
    await vi.waitFor(() => {
      expect(requests).toContain("/api/character-teams?characterId=7&season=2");
    });

    await user.selectOptions(select, "1");

    await vi.waitFor(() => {
      expect(requests).toContain("/api/character-teams?characterId=7&season=1");
    });
  });

  it("marks the shown character among the linked ones", async () => {
    const { activate } = renderView((c) => (
      <CharacterLinkedTab controller={c} />
    ));
    activate();

    const table = await screen.findByRole("table");
    await within(table).findByText("Name8");
    expect(requests).toEqual(["/api/characters?proPlayerId=1"]);
    const activeRow = table.querySelector("tr.active");
    expect(activeRow).not.toBeNull();
    expect(activeRow).toHaveTextContent("Name7");
  });

  it("loads match pages while the indicator is in view, again for another type", async () => {
    const user = userEvent.setup();
    const { activate } = renderView((c) => (
      <CharacterMatchesTab controller={c} />
    ));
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
    // The pages start over, the controls stay.
    expect(screen.getByLabelText("Type")).toBe(typeSelect);
    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toContain(
        "/api/character-matches?characterId=7&type=_1V1",
      );
    });
  });

  it("loads the MMR history of every race once per open, when the tab is shown", async () => {
    const user = userEvent.setup();
    const { activate, setState } = renderView((c) => (
      <CharacterMmrTab controller={c} />
    ));
    const histories = () =>
      requests
        .filter((request) => request.startsWith("/api/team-histories?"))
        .map((request) =>
          new URLSearchParams(request.split("?")[1]).getAll("teamLegacyUid"),
        );
    const races = [1, 2, 3, 4].map((race) => `201-0-2-2.11.${String(race)}`);
    expect(requests).toEqual([]);

    activate();
    await vi.waitFor(() => {
      expect(histories()).toEqual([races]);
    });
    setState({ reportsExpanded: true });

    await user.selectOptions(screen.getByLabelText("Team format"), "2V2");
    await vi.waitFor(() => {
      expect(histories()).toEqual([races, ["202-1-2-2.11."]]);
    });

    // Another character starts empty.
    const filters = () => document.getElementById("mmr-history-filters");
    await vi.waitFor(() => {
      expect(filters()).toHaveTextContent("(2V2, 0 entries)");
    });
    setState({ shown: { character: character(8), openId: 2, loadedAt: 0 } });
    expect(filters()).toBeEmptyDOMElement();
    await vi.waitFor(() => {
      expect(filters()).toHaveTextContent("(2V2, 0 entries)");
    });
    expect(histories()).toHaveLength(3);
  });
});
