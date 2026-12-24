import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore } from "zustand/vanilla";
import { createGate } from "../../../core/services/testing/fakes";
import { createApiClient } from "../../../core/api/client";
import { createEntityBuffer } from "../../../core/buffer/entityBuffer";
import { LOADING_STATUS } from "../../../core/domain/enums";
import { groupIds } from "../../../core/domain/group";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import type { GroupEntities } from "../../../core/queries/group";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { ApiClientProvider } from "../../../ui/api";
import { EntityBufferProvider } from "../../../ui/entityBuffer";
import { GroupOpenerProvider } from "../../../ui/groupOpener";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import type { GroupActions } from "../actions";
import { GroupCharactersTab } from "./GroupCharactersTab";
import { GroupClanHistoryTab } from "./GroupClanHistoryTab";
import { GroupEntitiesTab } from "./GroupEntitiesTab";
import { GroupLinksTab } from "./GroupLinksTab";
import { GroupMatchesTab } from "./GroupMatchesTab";
import { GroupOverlay, type GroupOverlayProps } from "./GroupOverlay";
import type { GroupTabProps } from "./tabProps";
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
  rated = true,
  clanId?: number,
): LadderDistinctCharacter {
  return {
    currentStats: { rating: rated ? 4000 : null, gamesPlayed: 100 - id },
    previousStats: {},
    totalGamesPlayed: 100,
    members: {
      character: {
        id,
        accountId: id,
        battlenetId: id,
        realm: 1,
        region: "EU",
        name: `Name${String(id)}#123`,
      },
      account: { id, partition: "GLOBAL", battleTag: `Tag${String(id)}#456` },
      ...(clanId === undefined
        ? {}
        : { clan: { id: clanId, tag: "AURA", region: "EU" } }),
    },
  };
}

const SEASONS = [2, 1].map((id) => ({
  region: "EU",
  pulseSeasonId: id,
  battlenetId: id,
  year: 2020,
  number: id,
  start: `2020-0${String(id)}-01`,
  end: `2020-0${String(id + 1)}-01`,
}));

const ENTITIES: GroupEntities = {
  characters: [character(7)],
  clans: [{ id: 1, tag: "AURA", region: "EU", name: "Aurora" }],
  proPlayers: [
    {
      proPlayer: { id: 3, nickname: "Serral" },
      proTeam: { shortName: "ENCE" },
    },
  ],
  accounts: [],
};

let requests: string[];
let groupCharacters: LadderDistinctCharacter[];
// Responses replacing the default ones, by path.
let responses: Map<string, (url: URL) => Response | Promise<Response>>;

beforeEach(() => {
  requests = [];
  groupCharacters = [character(7), character(8)];
  responses = new Map();
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
  Reflect.set(globalThis, "Session", { currentFollowing: null });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

// Answers by path; records requests with their query.
function respond(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  requests.push(url.pathname + url.search);
  const response = responses.get(url.pathname);
  if (response !== undefined) return response(url);
  switch (url.pathname) {
    case "/api/seasons":
      return Response.json(SEASONS);
    case "/api/characters":
      return Response.json(groupCharacters);
    case "/api/character-teams":
      return Response.json([]);
    case "/api/character-matches":
      return Response.json({
        result: [],
        navigation: { after: url.searchParams.has("after") ? null : "p2" },
      });
    case "/api/clan-histories":
      return Response.json({
        result: {
          events: [
            {
              playerCharacterId: 7,
              clanId: 1,
              type: "JOIN",
              created: "2020-01-01T00:00:00Z",
            },
          ],
          characters: [character(7)],
          clans: [{ id: 1, tag: "AURA", region: "EU" }],
        },
        navigation: { after: null },
      });
    case "/api/character-links":
      return Response.json(
        url.searchParams.getAll("characterId").map((id) => ({
          playerCharacterId: Number(id),
          links: [
            {
              playerCharacterId: Number(id),
              type: "REPLAY_STATS",
              relativeUrl: `p${id}`,
            },
          ],
          failedTypes: [],
        })),
      );
    default:
      return new Response(null, { status: 500 });
  }
}

const CONFIG = testRuntimeConfig();

const TAB_PROPS: GroupTabProps = {
  ids: groupIds({ clanId: [1] }),
  status: LOADING_STATUS.COMPLETE,
  openedAt: 0,
};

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

function renderView(view: ReactNode) {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => Promise.resolve(respond(request)),
  });
  const reported: string[] = [];
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => reported.push(error.message),
    }),
    defaultOptions: { queries: { retry: false } },
  });
  const openGroup = vi.fn();
  const settings = new SettingsStore(new MemoryStorage());
  const buffer = createEntityBuffer(() => 0);
  const tabPane = (content: ReactNode) => (
    <section className="tab-pane">{content}</section>
  );
  const result = render(tabPane(view), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <RuntimeConfigProvider config={CONFIG}>
        <QueryClientProvider client={queryClient}>
          <ApiClientProvider client={client}>
            <SettingsProvider store={settings}>
              <EntityBufferProvider buffer={buffer}>
                <GroupOpenerProvider open={openGroup}>
                  {children}
                </GroupOpenerProvider>
              </EntityBufferProvider>
            </SettingsProvider>
          </ApiClientProvider>
        </QueryClientProvider>
      </RuntimeConfigProvider>
    ),
  });
  const activate = () => {
    act(() => {
      result.container.querySelector(".tab-pane")?.classList.add("active");
    });
  };
  const show = (next: ReactNode) => {
    result.rerender(tabPane(next));
  };
  return { openGroup, activate, show, reported, queryClient };
}

describe("GroupEntitiesTab", () => {
  it("shows the entities, hides empty sections", () => {
    renderView(
      <GroupEntitiesTab entities={ENTITIES} status={LOADING_STATUS.COMPLETE} />,
    );

    expect(
      within(
        document.getElementById("group-group-characters-table") ??
          document.body,
      ).getByText("Name7"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Accounts" }).closest("section"),
    ).toHaveClass("d-none");
    expect(
      screen.getByRole("heading", { name: "Players" }).closest("section"),
    ).not.toHaveClass("d-none");
  });

  it("opens the group of a player", async () => {
    const user = userEvent.setup();
    const { openGroup } = renderView(
      <GroupEntitiesTab entities={ENTITIES} status={LOADING_STATUS.COMPLETE} />,
    );

    const link = screen.getByRole("link", { name: "[ENCE]Serral" });
    expect(link).toHaveAttribute("href", "/group?proPlayerId=3");
    await user.click(link);

    expect(openGroup).toHaveBeenCalledWith(groupIds({ proPlayerId: [3] }));
  });
});

describe("group tab panes", () => {
  it("loads the group's characters when the tab is shown", async () => {
    const { activate } = renderView(<GroupCharactersTab {...TAB_PROPS} />);
    expect(requests).toEqual([]);

    activate();

    const table = await screen.findByRole("table");
    await within(table).findByText("Name8");
    expect(requests).toEqual(["/api/characters?clanId=1"]);
  });

  it("loads match pages of the group while the indicator is in view", async () => {
    const { activate } = renderView(<GroupMatchesTab {...TAB_PROPS} />);
    activate();

    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toEqual(["/api/character-matches?clanId=1"]);
    });
    await scrollToIndicator();
    await vi.waitFor(() => {
      expect(requests).toEqual([
        "/api/character-matches?clanId=1",
        "/api/character-matches?clanId=1&after=p2",
      ]);
    });
    expect(screen.getByLabelText("Type")).toHaveAttribute(
      "id",
      "matches-type-group",
    );
  });

  it("loads the clan history while the indicator is in view", async () => {
    const { activate } = renderView(<GroupClanHistoryTab {...TAB_PROPS} />);
    activate();

    await scrollToIndicator();

    const table = await screen.findByRole("table");
    expect(await within(table).findByTitle("Joined")).toHaveClass(
      "text-success icofont-arrow-right",
    );
    expect(within(table).getByText("Name7")).toBeInTheDocument();
    expect(within(table).getByRole("link", { name: "AURA" })).toHaveAttribute(
      "href",
      "/group?clanId=1",
    );
    expect(requests).toEqual(["/api/clan-histories?clanId=1"]);
  });

  it("fails and reports a clan history page with an event of an unknown character", async () => {
    responses.set("/api/clan-histories", () =>
      Response.json({
        result: {
          events: [
            {
              playerCharacterId: 9,
              clanId: 1,
              type: "JOIN",
              created: "2020-01-01T00:00:00Z",
            },
          ],
          characters: [character(7)],
          clans: [{ id: 1, tag: "AURA", region: "EU" }],
        },
        navigation: { after: "p2" },
      }),
    );
    const { activate, reported } = renderView(
      <GroupClanHistoryTab {...TAB_PROPS} />,
    );
    activate();

    await scrollToIndicator();

    expect(
      await screen.findByRole("status", { name: "Failed to load data" }),
    ).toBeInTheDocument();
    expect(reported).toEqual(["No character 9 in the clan history"]);
    expect(screen.queryByText("Name7")).toBeNull();
  });
});

describe("GroupLinksTab", () => {
  it("links the profiles of the group's active characters", async () => {
    groupCharacters = [character(8), character(7), character(9, false)];
    const { activate } = renderView(<GroupLinksTab {...TAB_PROPS} />);
    activate();

    const link = await screen.findByRole("link", { name: "replaystats" });
    expect(link).toHaveAttribute(
      "href",
      "https://sc2replaystats.com/player/p7,p8,p9",
    );
    expect(requests).toEqual([
      "/api/characters?clanId=1",
      "/api/character-links?type=REPLAY_STATS&characterId=7&characterId=8&characterId=9",
    ]);
  });

  it("shows the active profile limit error without a link request", async () => {
    groupCharacters = Array.from({ length: 21 }, (_, i) => character(i + 1));
    const { activate } = renderView(<GroupLinksTab {...TAB_PROPS} />);
    activate();

    expect(
      await screen.findByText(
        "replaystats: Active profile limit exceeded(21/20)",
      ),
    ).toHaveClass("replaystats error");
    expect(
      screen.getByRole("status", { name: "Failed to load data" }),
    ).toBeInTheDocument();
    expect(requests).toEqual(["/api/characters?clanId=1"]);
  });

  it("lists active characters without a profile", async () => {
    responses.set("/api/character-links", () =>
      Response.json([
        {
          playerCharacterId: 7,
          links: [
            { playerCharacterId: 7, type: "REPLAY_STATS", relativeUrl: "p7" },
          ],
          failedTypes: [],
        },
        { playerCharacterId: 8, links: [], failedTypes: [] },
      ]),
    );
    const { activate } = renderView(<GroupLinksTab {...TAB_PROPS} />);
    activate();

    const caption = await screen.findByText(/Missing replaystats characters/);
    const table = caption.closest("table");
    expect(table).not.toBeNull();
    expect(caption.closest(".table-responsive")).toHaveClass(
      "missing replaystats",
    );
    expect(
      within(table ?? document.body).getByText("Best All League"),
    ).toBeInTheDocument();
    expect(
      within(table ?? document.body).getByText("Name8"),
    ).toBeInTheDocument();
  });

  it("marks failed link types without a link", async () => {
    responses.set("/api/character-links", () =>
      Response.json(
        [{ playerCharacterId: 7, links: [], failedTypes: ["REPLAY_STATS"] }],
        { status: 500 },
      ),
    );
    const { activate } = renderView(<GroupLinksTab {...TAB_PROPS} />);
    activate();

    expect(
      await screen.findByRole("status", { name: "Failed to load data" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "replaystats" })).toBeNull();
  });

  it("keeps the links of an earlier open while the group's characters load again", async () => {
    const { activate, show, queryClient } = renderView(
      <GroupLinksTab {...TAB_PROPS} />,
    );
    activate();
    const link = () => screen.queryByRole("link", { name: "replaystats" });
    await screen.findByRole("link", { name: "replaystats" });
    const gate = createGate();
    responses.set("/api/characters", async () => {
      await gate.opened;
      return Response.json([character(7)]);
    });
    requests = [];

    show(
      <GroupLinksTab
        key="reopened"
        {...TAB_PROPS}
        openedAt={Date.now() + 1000}
      />,
    );

    await vi.waitFor(() => {
      expect(requests).toEqual(["/api/characters?clanId=1"]);
    });
    expect(link()).toHaveAttribute(
      "href",
      "https://sc2replaystats.com/player/p7,p8",
    );
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    gate.open();
    await vi.waitFor(() => {
      expect(link()).toHaveAttribute(
        "href",
        "https://sc2replaystats.com/player/p7",
      );
    });
    expect(requests).toEqual([
      "/api/characters?clanId=1",
      "/api/character-links?type=REPLAY_STATS&characterId=7",
    ]);
    expect(queryClient.isFetching()).toBe(0);
  });

  it("is complete without characters", async () => {
    groupCharacters = [];
    const { activate } = renderView(<GroupLinksTab {...TAB_PROPS} />);
    activate();

    await vi.waitFor(() => {
      expect(requests).toEqual(["/api/characters?clanId=1"]);
    });
    expect(document.querySelector(".container-links")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("GroupOverlay", () => {
  const ACTIONS: GroupActions = {
    ...createStore(() => ({ reopened: 0 })),
    open: () => undefined,
  };
  const overlay = (
    shown: Pick<GroupOverlayProps, "search" | "entities" | "status" | "tab">,
  ) => (
    <GroupOverlay
      {...shown}
      actions={ACTIONS}
      tabHref={(tab) => `/${tab}`}
      onClose={() => undefined}
      onBack={() => undefined}
    />
  );
  const loaded = (search: string, tab?: string) =>
    overlay({
      search,
      entities: ENTITIES,
      status: LOADING_STATUS.COMPLETE,
      tab,
    });
  const title = () => document.getElementById("group-title");

  it("starts empty with another group, its tab shows the request", async () => {
    const tab = "group-characters";
    const { show } = renderView(loaded("?clanId=1", tab));
    expect(title()).toHaveTextContent("[AURA] Aurora(+2)");
    const pane = () => {
      const element = document.getElementById(tab);
      if (element === null) throw new Error("No characters tab");
      return within(element);
    };
    await pane().findByText("Name8");

    const other = { search: "?clanId=2", entities: undefined, tab };
    show(overlay({ ...other, status: LOADING_STATUS.IN_PROGRESS }));
    expect(title()).toBeEmptyDOMElement();
    expect(pane().queryByText("Name8")).toBeNull();
    expect(pane().getByLabelText("Loading...")).toBeInTheDocument();

    show(overlay({ ...other, status: LOADING_STATUS.ERROR }));
    expect(pane().getByLabelText("Failed to load data")).toBeInTheDocument();
    expect(requests).not.toContain("/api/characters?clanId=2");

    show(loaded("?clanId=2", tab));
    await pane().findByText("Name8");
    expect(requests).toContain("/api/characters?clanId=2");
  });

  it("keeps the shown teams while another queue loads, the season for other groups", async () => {
    const user = userEvent.setup();
    const tab = "group-teams";
    responses.set("/api/character-teams", () => Response.json([team(1234)]));
    const { show } = renderView(loaded("?clanId=1", tab));
    await screen.findByText("1234");
    expect(requests).toContain(
      "/api/character-teams?clanId=1&queue=LOTV_1V1&season=2",
    );
    const gate = createGate();
    responses.set("/api/character-teams", async () => {
      await gate.opened;
      return Response.json([team(4321)]);
    });

    await user.selectOptions(screen.getByLabelText("Mode"), "LOTV_2V2");

    await vi.waitFor(() => {
      expect(requests).toContain(
        "/api/character-teams?clanId=1&queue=LOTV_2V2&season=2",
      );
    });
    expect(screen.getByText("1234")).toBeInTheDocument();
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText("4321")).toBeInTheDocument();
    expect(screen.queryByText("1234")).toBeNull();

    await user.selectOptions(screen.getByLabelText("Season"), "1");
    show(loaded("?clanId=2", tab));
    expect(screen.queryByText("4321")).toBeNull();
    expect(screen.getByLabelText("Season")).toHaveValue("1");
    await vi.waitFor(() => {
      expect(requests).toContain(
        "/api/character-teams?clanId=2&queue=LOTV_2V2&season=1",
      );
    });
  });
});
