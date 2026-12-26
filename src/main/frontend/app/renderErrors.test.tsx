import { act, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { documentTitle, viewHead } from "../core/domain/pageHead";
import type { LadderTeam } from "../core/queries/teams";
import { createGate } from "../core/services/testing/fakes";
import type { AppContext } from "./AppProviders";
import { FEATURED_STREAMS_ROOT_ID } from "./FeaturedStreamsPanel";
import { mountApp } from "./mountApp";
import { testAppContext } from "./testing/appContext";

const FILTER = "season=1&queue=LOTV_1V1&teamType=ARRANGED";
const FILTER_2V2 = FILTER.replace("1V1", "2V2");

/** Messages of the window's `error` events, which the app shell reports. */
let reported: string[];

beforeEach(() => {
  reported = [];
  const onError = (event: ErrorEvent) => {
    reported.push(event.message);
  };
  window.addEventListener("error", onError);
  onTestFinished(() => {
    window.removeEventListener("error", onError);
  });
  // The test DOM has none.
  vi.stubGlobal("reportError", (error: Error) => {
    window.dispatchEvent(
      new ErrorEvent("error", { error, message: error.message }),
    );
  });
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Tier ranges of a league the frontend doesn't know for 1v1; one stream.
 *
 * @param overrides other answers by path
 * @param answer2v2 holds the tier ranges of 2v2 back
 */
function apiContext(
  overrides: Readonly<Record<string, unknown>> = {},
  answer2v2 = Promise.resolve(),
): AppContext {
  return testAppContext({
    fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const league = url.searchParams.get("queue") === "LOTV_1V1" ? "99" : "2";
      const responses: Readonly<Record<string, unknown>> = {
        "/api/tier-thresholds": { EU: { [league]: { "0": [1, 2] } } },
        "/api/stats/activity": {},
        "/api/teams": { result: [], navigation: {} },
        "/api/streams": { streams: [UNKNOWN_LEAGUE_STREAM], errors: [] },
        ...overrides,
      };
      if (url.pathname === "/api/tier-thresholds" && league === "2")
        await answer2v2;
      return Response.json(responses[url.pathname] ?? []);
    },
  });
}

const CHARACTER = {
  leagueMax: 5,
  currentStats: {},
  previousStats: {},
  members: {
    character: {
      id: 1,
      accountId: 3,
      battlenetId: 1,
      realm: 1,
      region: "EU",
      name: "Kestrel#123",
    },
    account: { id: 3, partition: "GLOBAL", battleTag: "Kestrel#123" },
  },
};

const UNKNOWN_LEAGUE_TEAM = {
  id: 1,
  rating: 5500,
  wins: 3,
  losses: 2,
  ties: 0,
  divisionId: 1,
  league: { queueType: 201, teamType: 0, type: 99 },
  legacyId: "1.2.3",
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
};

const UNKNOWN_LEAGUE_STREAM = {
  stream: { id: "1", service: "TWITCH", title: "ladder", userName: "nova" },
  team: {
    league: { queueType: 201, teamType: 0, type: 99 },
    legacyId: "1.2.3",
    queueType: 201,
    teamType: 0,
    region: "EU",
    season: 1,
    rating: 5500,
    lastPlayed: "2020-01-01T00:00:00Z",
    members: [],
  },
};

async function mount(path: string, context: AppContext) {
  history.replaceState(null, "", path);
  const element = document.createElement("div");
  document.body.append(element);
  const root = await act(async () => {
    const mounted = mountApp(element, context);
    await Promise.resolve();
    return mounted;
  });
  onTestFinished(() => {
    act(() => {
      root.unmount();
    });
    element.remove();
  });
  return { element, user: userEvent.setup() };
}

function byId(id: string) {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`No #${id}`);
  return element;
}

const errorMark = (id: string) =>
  within(byId(id)).queryByRole("status", {
    name: "Failed to load data",
    hidden: true,
  });
const tab = (navId: string, name: string) =>
  within(byId(navId)).getByRole("tab", { name });

it("keeps the page when a tab fails; the tab recovers with another search", async () => {
  const gate = createGate();
  const context = apiContext({}, gate.opened);
  const { user } = await mount(`/ladder/tiers?${FILTER}`, context);

  await waitFor(() => {
    expect(errorMark("stats-tier")).toBeInTheDocument();
  });
  expect(reported).toHaveLength(1);
  await user.click(tab("stats-tabs", "Race"));
  await waitFor(() => {
    expect(byId("stats-race")).toHaveClass("active");
  });
  expect(errorMark("stats-race")).toBeNull();
  await user.click(tab("main-tabs", "My"));
  await waitFor(() => {
    expect(byId("personal")).toHaveClass("active");
  });
  // Hidden, it didn't fail again.
  expect(reported).toHaveLength(1);

  // Shown again, it retries.
  act(() => {
    context.navigation.navigate(`/ladder/tiers?${FILTER}`);
  });
  await waitFor(() => {
    expect(reported).toHaveLength(2);
  });
  expect(errorMark("stats-tier")).toBeInTheDocument();
  act(() => {
    context.navigation.navigate(`/ladder/tiers?${FILTER_2V2}`);
  });
  // The tabs still get the previous stats, the tier tab would fail again.
  await waitFor(() => {
    expect(
      within(byId("stats-race")).getByRole("status", {
        name: "Loading...",
        hidden: true,
      }),
    ).toBeInTheDocument();
  });
  expect(errorMark("stats-tier")).toBeInTheDocument();
  gate.open();

  await waitFor(() => {
    expect(byId("stats-tier")).toHaveTextContent("1-2");
  });
  expect(errorMark("stats-tier")).toBeNull();
  expect(reported).toHaveLength(2);
});

it("keeps the page when a featured stream fails", async () => {
  // Displayed: the streams load.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(target: Element) {
        const entry: ResizeObserverEntry = {
          target,
          contentRect: new DOMRect(0, 0, 100, 100),
          borderBoxSize: [],
          contentBoxSize: [],
          devicePixelContentBoxSize: [],
        };
        this.callback([entry], this);
      }
      unobserve() {
        return;
      }
      disconnect() {
        return;
      }
    },
  );
  const column = document.createElement("div");
  column.id = FEATURED_STREAMS_ROOT_ID;
  document.body.append(column);
  onTestFinished(() => {
    column.remove();
  });
  const { user } = await mount("/personal/settings", apiContext());

  await waitFor(() => {
    expect(errorMark(FEATURED_STREAMS_ROOT_ID)).toBeInTheDocument();
  });
  expect(reported).toHaveLength(1);
  await user.click(tab("main-tabs", "Search"));

  await waitFor(() => {
    expect(byId("search-all")).toHaveClass("active");
  });
});

it("keeps an overlay's buttons when its tab fails", async () => {
  const { user } = await mount(
    "/character/1/characters",
    apiContext({ "/api/characters": [{ ...CHARACTER, leagueMax: 99 }] }),
  );

  await waitFor(() => {
    expect(errorMark("player-stats-characters")).toBeInTheDocument();
  });
  expect(reported).toHaveLength(1);
  const overlay = within(byId("player-info"));
  expect(overlay.getByRole("button", { name: "Back" })).toBeInTheDocument();
  const [close] = overlay.getAllByRole("button", { name: "Close" });
  if (close === undefined) throw new Error("No close button");
  await user.click(close);

  await waitFor(() => {
    expect(document.getElementById("player-info")).toBeNull();
  });
  expect(byId("stats")).toBeVisible();
});

it("keeps the page when an overlay fails outside its tabs", async () => {
  const { element, user } = await mount(
    "/character/1",
    apiContext({
      "/api/characters": [CHARACTER],
      "/api/character/report/list/1": [{}],
    }),
  );

  await waitFor(() => {
    expect(reported).toHaveLength(1);
  });
  expect(document.getElementById("player-info")).toBeNull();
  expect(
    within(element).getByRole("status", { name: "Failed to load data" }),
  ).toBeInTheDocument();
  await user.click(tab("main-tabs", "My"));

  await waitFor(() => {
    expect(byId("personal")).toHaveClass("active");
  });
  expect(
    within(element).queryByRole("status", { name: "Failed to load data" }),
  ).toBeNull();
});

it("keeps the page when its title can't be built", async () => {
  const { members } = CHARACTER;
  const unnamed = { ...members.character, name: undefined };
  const { user } = await mount(
    "/character/1",
    apiContext({
      "/api/characters": [
        { ...CHARACTER, members: { ...members, character: unnamed } },
      ],
    }),
  );

  // The title and the view, which has the same name.
  await waitFor(() => {
    expect(reported).toHaveLength(2);
  });
  expect(document.getElementById("app-error")).toBeNull();
  expect(document.title).toBe(
    documentTitle(viewHead("player-stats-mmr").title),
  );
  await user.click(tab("main-tabs", "My"));

  await waitFor(() => {
    expect(byId("personal")).toHaveClass("active");
  });
  expect(reported).toHaveLength(2);
});

it("keeps the page when the buffer fails", async () => {
  const context = apiContext();
  const { user } = await mount("/personal/settings", context);

  act(() => {
    // The API types only have the known leagues.
    context.buffer.toggleTeam(UNKNOWN_LEAGUE_TEAM as unknown as LadderTeam);
  });

  expect(errorMark("team-buffer")).toBeInTheDocument();
  expect(reported).toHaveLength(1);
  await user.click(tab("main-tabs", "Search"));

  await waitFor(() => {
    expect(byId("search-all")).toHaveClass("active");
  });
});

it("offers a reload when the whole page fails", async () => {
  const context = apiContext();
  const { element } = await mount("/personal/settings", {
    ...context,
    dialogs: {
      ...context.dialogs,
      getState: () => {
        throw new Error("layout bug");
      },
    },
  });

  expect(
    await within(element).findByRole("button", { name: "Reload" }),
  ).toBeInTheDocument();
  expect(reported).toEqual(["layout bug"]);
});
