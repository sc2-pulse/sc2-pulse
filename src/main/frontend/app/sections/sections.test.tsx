import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { testRuntimeConfig } from "../../core/config/testing/runtimeConfig";
import { currentIsoDateString } from "../../core/time/clock";
import { TEAM_MMR_HISTORY } from "../../core/settings/keys";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createGate, type Gate } from "../../core/services/testing/fakes";
import { defaultOnlineSearch } from "../../features/online";
import { AppProviders, type AppContext } from "../AppProviders";
import { createAppRouter } from "../router";
import { testAccountData, testAppContext } from "../testing/appContext";

const FILTER = "season=1&queue=LOTV_1V1&teamType=ARRANGED";

/** Answers API requests by path with empty data; records them. */
function fakeApi(responses: Readonly<Record<string, unknown>> = {}) {
  const requests: string[] = [];
  const fetch = (input: RequestInfo | URL): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push(url.pathname + url.search);
    const path = url.pathname;
    const body =
      responses[path] ??
      (path === "/api/teams" ? { result: [], navigation: {} } : []);
    return Promise.resolve(Response.json(body));
  };
  return { requests, fetch };
}

async function renderApp(path: string, context: AppContext) {
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter(context, history);
  await router.load();
  render(
    <AppProviders context={context}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await waitFor(() => {
    expect(document.getElementById("main-tabs")).not.toBeNull();
  });
  return history;
}

function byId(id: string) {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`No #${id}`);
  return element;
}

describe("Stats section", () => {
  const FILTER_2V2 = FILTER.replace("1V1", "2V2");
  const FILTER_3V3 = FILTER.replace("1V1", "3V3");
  const STATS_PATHS = [
    "/api/stats/player-base",
    "/api/stats/activity",
    "/api/ladder/stats/league",
    "/api/tier-thresholds",
  ];

  function season(id: number) {
    return {
      region: "EU",
      pulseSeasonId: id,
      battlenetId: id,
      year: 2020,
      number: id,
      start: `2020-0${String(id)}-01T00:00:00Z`,
      end: `2020-0${String(id + 1)}-01T00:00:00Z`,
    };
  }

  function ladderTeam(rating: number) {
    return {
      id: rating,
      rating,
      wins: 30,
      losses: 20,
      ties: 0,
      divisionId: 1,
      league: { type: 0, queueType: 201, teamType: 0 },
      legacyId: "1.1.1",
      primaryDataUpdated: "2020-01-01T00:00:00Z",
      region: "EU",
      season: 1,
    };
  }

  const RATINGS: Readonly<Record<string, number>> = {
    LOTV_1V1: 1000,
    LOTV_2V2: 2000,
    LOTV_3V3: 3000,
  };

  /**
   * Seasons 2 (the current one) and 1; ladders of two pages, one team each: its
   * rating is the queue's, plus the season, plus 100 on the second page.
   */
  function ladderApi() {
    /** Ladder pages, e.g. "LOTV_1V1 1" or "LOTV_1V1 1 after=next". */
    const pages: string[] = [];
    /** Queues of the requested stats, by path. */
    const stats: string[] = [];
    /** By page or stats path. */
    const gates = new Map<string, Gate>();
    const failing = new Set<string>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const { pathname, searchParams } = url;
      const statsPath = STATS_PATHS.find((path) => pathname.startsWith(path));
      const queue =
        searchParams.get("queue") ?? /LOTV_\w+/.exec(pathname)?.[0] ?? "";
      const cursor = ["before", "after"].find((name) => searchParams.has(name));
      let key = statsPath ?? pathname;
      if (pathname === "/api/teams") {
        const seasonId = searchParams.get("season") ?? "";
        key = `${queue} ${seasonId}`;
        if (cursor !== undefined)
          key += ` ${cursor}=${searchParams.get(cursor) ?? ""}`;
        pages.push(key);
      } else if (statsPath !== undefined) stats.push(`${statsPath} ${queue}`);
      const isFailing = failing.has(key);
      await gates.get(key)?.opened;
      if (isFailing) return new Response(null, { status: 500 });
      if (pathname === "/api/seasons")
        return Response.json([season(2), season(1)]);
      if (pathname === "/api/tier-thresholds")
        return Response.json({ EU: { "2": { "0": [1, 2] } } });
      if (pathname === "/api/stats/activity") return Response.json({});
      if (pathname !== "/api/teams") return Response.json([]);
      const token = cursor === undefined ? null : searchParams.get(cursor);
      const rating =
        (RATINGS[queue] ?? 0) + Number(searchParams.get("season") ?? 0);
      if (token === null)
        return Response.json({
          navigation: { after: "next" },
          result: [ladderTeam(rating)],
        });
      return Response.json(
        token === "next"
          ? {
              navigation: { before: "previous", after: "end" },
              result: [ladderTeam(rating + 100)],
            }
          : { navigation: {}, result: [] },
      );
    };
    return { pages, stats, gates, failing, fetch };
  }

  async function renderLadder(path: string) {
    const api = ladderApi();
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(path, context);
    return { api, context, history, user: userEvent.setup() };
  }

  const ladder = () => byId("ladder");
  const results = () => byId("generated-info-all");
  const statsTab = (name: string) =>
    within(byId("stats-tabs")).getByRole("tab", { name });
  const mainStatsTab = () =>
    within(byId("main-tabs")).getByRole("tab", { name: "Stats" });
  const settled = (context: AppContext) =>
    waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });
  const submit = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(
      within(byId("form-ladder")).getByRole("button", { name: "Show" }),
    );
  const pageButton = (name: string) => {
    const [button] = within(byId("ladder-top")).getAllByText(name);
    if (button === undefined) throw new Error(`no ${name}`);
    return button;
  };

  it("shows the filters only on the home route, also after a ladder", async () => {
    const { api, context, history } = await renderLadder("/");
    await settled(context);

    expect(byId("form-ladder")).toHaveClass("collapse", "show");
    expect(results()).toHaveClass("d-none");
    expect(api.pages).toEqual([]);
    expect(api.stats).toEqual([]);

    history.push(`/ladder?${FILTER_2V2}`);
    expect(await within(ladder()).findByText("2001")).toBeInTheDocument();
    expect(results()).not.toHaveClass("d-none");
    history.push("/");

    await waitFor(() => {
      expect(results()).toHaveClass("d-none");
    });
    expect(screen.getByLabelText("Format")).toHaveValue("LOTV_1V1");
    expect(api.pages).toHaveLength(1);
  });

  it.each([
    ["/ladder", "/ladder", 0],
    ["/ladder/race?foo=1", "/ladder/race", 4],
    ["/stats/match-up", "/stats/match-up", 4],
  ])(
    "opens the current season on the bare route %s",
    async (path, route, statsCount) => {
      const api = ladderApi();
      const gate = createGate();
      api.gates.set("/api/seasons", gate);
      const context = testAppContext({ fetch: api.fetch });
      const history = await renderApp(path, context);
      gate.open();

      await waitFor(() => {
        expect(history.location.pathname + history.location.search).toBe(
          `${route}?season=2&queue=LOTV_1V1&teamType=ARRANGED` +
            (path.endsWith("foo=1") ? "&foo=1" : ""),
        );
      });
      await waitFor(() => {
        expect(results()).not.toHaveClass("d-none");
      });
      await settled(context);
      expect(history.length).toBe(1);
      expect(screen.getByLabelText("Season")).toHaveValue("2");
      expect(api.stats).toHaveLength(statsCount);
    },
  );

  it("shows its loading status while the current season is unknown, an error without it", async () => {
    const api = ladderApi();
    const gate = createGate();
    api.gates.set("/api/seasons", gate);
    api.failing.add("/api/seasons");
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp("/ladder", context);
    const section = within(byId("stats"));

    expect(
      section.getByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    gate.open();

    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(history.location.href).toBe("/ladder");
    expect(
      section.getByRole("status", {
        name: "Failed to load data",
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(api.pages).toEqual([]);
  });

  it("doesn't pull the user back once the current season is known", async () => {
    const api = ladderApi();
    const gate = createGate();
    api.gates.set("/api/seasons", gate);
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp("/ladder", context);

    history.push("/personal/settings");
    gate.open();
    await settled(context);

    expect(history.location.href).toBe("/personal/settings");
    expect(api.pages).toEqual([]);
  });

  it("loads and renders the stats once a stats tab is shown, switching back requests nothing", async () => {
    const { api, context, history, user } = await renderLadder(
      `/ladder?${FILTER}`,
    );
    expect(await within(ladder()).findByText("1001")).toBeInTheDocument();
    await user.click(pageButton(">"));
    expect(await within(ladder()).findByText("1101")).toBeInTheDocument();
    await settled(context);
    expect(api.stats).toEqual([]);
    expect(byId("stats-race")).toBeEmptyDOMElement();

    await user.click(statsTab("Tiers"));

    expect(history.location.href).toBe(`/ladder/tiers?${FILTER}`);
    await waitFor(() => {
      expect(byId("stats-tier")).toHaveTextContent("1-2");
    });
    expect(api.stats.toSorted()).toEqual(
      STATS_PATHS.map((path) => `${path} LOTV_1V1`).toSorted(),
    );
    expect(byId("stats-race")).toBeEmptyDOMElement();
    expect(statsTab("Match-up")).toHaveAttribute(
      "href",
      `/stats/match-up?${FILTER}`,
    );
    // The ladder tab keeps the shown page.
    expect(statsTab("Ladder")).toHaveAttribute(
      "href",
      `/ladder?${FILTER}&after=next`,
    );
    await user.click(statsTab("Ladder"));
    await settled(context);
    expect(ladder()).toHaveTextContent("1101");
    await user.click(statsTab("Race"));
    await settled(context);
    expect(byId("stats-race")).not.toBeEmptyDOMElement();
    expect(api.pages).toEqual(["LOTV_1V1 1", "LOTV_1V1 1 after=next"]);
    expect(api.stats).toHaveLength(4);
  });

  it("loads the ladder of a stats tab's filter once its tab is shown", async () => {
    const { api, context, history, user } = await renderLadder(
      `/ladder/race?${FILTER}`,
    );
    await settled(context);
    expect(api.stats).toHaveLength(4);
    expect(api.pages).toEqual([]);

    // The form keeps the tab.
    await user.selectOptions(screen.getByLabelText("Format"), "LOTV_2V2");
    await submit(user);
    await settled(context);
    expect(history.location.href).toBe(`/ladder/race?${FILTER_2V2}`);
    expect(api.stats).toHaveLength(8);
    await user.click(statsTab("Ladder"));

    expect(await within(ladder()).findByText("2001")).toBeInTheDocument();
    expect(history.location.href).toBe(`/ladder?${FILTER_2V2}`);
    expect(api.stats).toHaveLength(8);
  });

  it("shows a submitted filter of the home route, again if it's resubmitted; back shows the previous one", async () => {
    const { api, context, history, user } = await renderLadder("/");
    await waitFor(() => {
      expect(screen.getByLabelText("Season")).toHaveValue("2");
    });

    await submit(user);
    expect(await within(ladder()).findByText("1002")).toBeInTheDocument();
    expect(history.location.href).toBe(`/ladder?${FILTER.replace("1", "2")}`);
    await submit(user);
    await waitFor(() => {
      expect(api.pages).toEqual(["LOTV_1V1 2", "LOTV_1V1 2"]);
    });
    expect(history.length).toBe(2);

    await user.selectOptions(screen.getByLabelText("Season"), "1");
    expect(api.pages).toHaveLength(2);
    await submit(user);
    expect(await within(ladder()).findByText("1001")).toBeInTheDocument();
    history.back();

    expect(await within(ladder()).findByText("1002")).toBeInTheDocument();
    expect(screen.getByLabelText("Season")).toHaveValue("2");
    await settled(context);
  });

  it("shows its own loading status over the previous ladder and stats", async () => {
    const { api, context, history, user } = await renderLadder(
      `/ladder?${FILTER}`,
    );
    await within(ladder()).findByText("1001");
    await user.click(statsTab("Race"));
    await settled(context);
    await user.click(statsTab("Ladder"));
    await settled(context);
    const pageGate = createGate();
    const statsGate = createGate();
    api.gates.set("LOTV_2V2 1", pageGate);
    api.gates.set("/api/tier-thresholds", statsGate);
    const loading = (pane: string) =>
      within(byId(pane)).queryByRole("status", {
        name: "Loading...",
        hidden: true,
      });

    history.push(`/ladder?${FILTER_2V2}`);

    await waitFor(() => {
      expect(loading("ladder-top")).toBeInTheDocument();
    });
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(ladder()).toHaveTextContent("1001");
    pageGate.open();
    expect(await within(ladder()).findByText("2001")).toBeInTheDocument();
    expect(loading("ladder-top")).toBeNull();
    history.push(`/ladder/race?${FILTER_2V2}`);

    await waitFor(() => {
      expect(loading("stats-race")).toBeInTheDocument();
    });
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    statsGate.open();
    await waitFor(() => {
      expect(loading("stats-race")).toBeNull();
    });
  });

  it.each([false, true])(
    "ignores a slower older ladder (failing: %s)",
    async (isFailing) => {
      const { api, context, history } = await renderLadder(`/ladder?${FILTER}`);
      await within(ladder()).findByText("1001");
      const gate = createGate();
      api.gates.set("LOTV_2V2 1", gate);
      if (isFailing) api.failing.add("LOTV_2V2 1");

      history.push(`/ladder?${FILTER_2V2}`);
      await waitFor(() => {
        expect(api.pages).toHaveLength(2);
      });
      history.push(`/ladder?${FILTER_3V3}`);
      await within(ladder()).findByText("3001");
      gate.open();
      await settled(context);

      expect(ladder()).toHaveTextContent("3001");
      expect(context.requestStatus.getState().error).toBeNull();
    },
  );

  it("shows no ladder after a failure, its stats stay usable", async () => {
    const { api, context, history } = await renderLadder(`/ladder?${FILTER}`);
    await within(ladder()).findByText("1001");
    api.failing.add("LOTV_2V2 1");

    history.push(`/ladder?${FILTER_2V2}`);

    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(ladder()).toHaveClass("d-none");
    expect(
      within(byId("ladder-top")).getByRole("status", {
        name: "Failed to load data",
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(statsTab("Race")).toHaveAttribute(
      "href",
      `/ladder/race?${FILTER_2V2}`,
    );
  });

  it("shows the stats that loaded if others failed; another stats tab retries them", async () => {
    const api = ladderApi();
    api.failing.add("/api/stats/activity");
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(`/ladder/region?${FILTER}`, context);

    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(byId("stats-region")).toHaveTextContent("Region distribution");
    const failed = () =>
      within(byId("stats-region")).queryByRole("status", {
        name: "Failed to load data",
        hidden: true,
      });
    expect(failed()).toBeInTheDocument();
    context.requestStatus.dismissError();
    api.failing.clear();
    history.push(`/ladder/race?${FILTER}`);

    await waitFor(() => {
      expect(failed()).toBeNull();
    });
    expect(context.requestStatus.getState().error).toBeNull();
    expect(api.stats).toHaveLength(8);
  });

  it("shows the end of the ladder as an empty page leading to the first one", async () => {
    const { history, user } = await renderLadder(
      `/ladder?${FILTER}&after=next`,
    );
    await within(ladder()).findByText("1101");

    await user.click(pageButton(">"));

    await waitFor(() => {
      expect(ladder()).not.toHaveTextContent("1101");
    });
    expect(history.location.href).toBe(`/ladder?${FILTER}&after=end`);
    for (const label of ["<", ">"])
      expect(pageButton(label)).toHaveAttribute("aria-disabled", "true");
    await user.click(pageButton("First"));
    expect(await within(ladder()).findByText("1001")).toBeInTheDocument();
    expect(history.location.href).toBe(`/ladder?${FILTER}`);
  });

  it("shows the first page instead of an empty one before it", async () => {
    const { api, history } = await renderLadder(
      `/ladder?${FILTER}&before=previous`,
    );

    expect(await within(ladder()).findByText("1001")).toBeInTheDocument();
    expect(history.location.href).toBe(`/ladder?${FILTER}`);
    expect(history.length).toBe(1);
    expect(api.pages).toEqual(["LOTV_1V1 1 before=previous", "LOTV_1V1 1"]);
  });

  it("updates the ladder's rows in place when another page is shown", async () => {
    const { user } = await renderLadder(`/ladder?${FILTER}`);
    const row = (await within(ladder()).findByText("1001")).closest("tr");

    await user.click(pageButton(">"));

    await waitFor(() => {
      expect(row).toHaveTextContent("1101");
    });
    expect(row).toBeInTheDocument();
  });

  it("keeps unsubmitted changes when another page is shown", async () => {
    const { user } = await renderLadder(`/ladder?${FILTER}`);
    await within(ladder()).findByText("1001");

    await user.selectOptions(screen.getByLabelText("Format"), "LOTV_2V2");
    await user.click(pageButton(">"));

    await within(ladder()).findByText("1101");
    expect(screen.getByLabelText("Format")).toHaveValue("LOTV_2V2");
  });

  it.each([
    [
      "/ladder?season=1&queue=LOTV_2V2&teamType=ARRANGED&region=EU&after=next",
      "/ladder?season=2&queue=LOTV_2V2&teamType=ARRANGED&region=EU",
    ],
    [
      "/ladder/race?season=1&queue=LOTV_2V2&teamType=ARRANGED",
      "/ladder/race?season=2&queue=LOTV_2V2&teamType=ARRANGED",
    ],
    // A page of the current season stays.
    [
      "/ladder?season=2&queue=LOTV_1V1&teamType=ARRANGED&after=next",
      "/ladder?season=2&queue=LOTV_1V1&teamType=ARRANGED&after=next",
    ],
  ])(
    "the main tab of %s leads to the current season",
    async (path, current) => {
      const { context, history, user } = await renderLadder(path);
      await settled(context);

      await user.click(screen.getByRole("tab", { name: "My" }));
      // Without the season for crawlers.
      expect(mainStatsTab()).toHaveAttribute("href", path.split("?")[0]);
      await user.hover(mainStatsTab());
      expect(mainStatsTab()).toHaveAttribute("href", current);
      await user.click(mainStatsTab());

      expect(history.location.href).toBe(current);
      await waitFor(() => {
        expect(screen.getByLabelText("Season")).toHaveValue("2");
      });
    },
  );

  it.each([
    ["/ladder", `${FILTER}&sort=wins`, "sort=wins"],
    ["/ladder", "after=next", "season (missing)"],
    ["/ladder/race", "season=1", "queue (missing), teamType (missing)"],
  ])(
    "reports the invalid URL %s?%s without a request",
    async (path, search, message) => {
      const { api } = await renderLadder(`${path}?${search}`);

      expect(
        await screen.findByRole("dialog", { name: "Generation error" }),
      ).toHaveTextContent(`Invalid parameters: ${message}`);
      expect(api.pages).toEqual([]);
      expect(api.stats).toEqual([]);
      expect(results()).toHaveClass("d-none");
    },
  );
});

describe("Search section", () => {
  it("searches the URL's name, then a submitted one with a new history entry", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp("/search/players?name=Serral", context);

    await waitFor(() => {
      expect(api.requests).toEqual(["/api/characters?query=Serral"]);
    });
    const input = screen.getByRole("searchbox");
    await user.clear(input);
    await user.type(input, "Maru{Enter}");

    await waitFor(() => {
      expect(history.location.href).toBe("/search/players?name=Maru");
    });
    expect(history.length).toBe(2);
    // The loader doesn't search the URL it was just given.
    expect(api.requests).toEqual([
      "/api/characters?query=Serral",
      "/api/characters?query=Maru",
    ]);
  });

  it("remembers a tool's URL", async () => {
    const user = userEvent.setup();
    const api = fakeApi({ "/api/teams": [] });
    const context = testAppContext({ fetch: api.fetch });
    await renderApp("/search/teams?queue=LOTV_2V2&league=GOLD", context);
    const tabs = within(byId("search-tabs"));

    await user.click(tabs.getByRole("tab", { name: "Player" }));

    expect(tabs.getByRole("tab", { name: "Team" })).toHaveAttribute(
      "href",
      "/search/teams?queue=LOTV_2V2&league=GOLD",
    );
    expect(byId("search")).toHaveClass("active");
  });
});

/** A player search API whose answers name the searched player. */
function playerApi() {
  const names: string[] = [];
  const gates = new Map<string, Gate>();
  const failing = new Set<string>();
  const fetch = async (input: RequestInfo | URL): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const name = url.searchParams.get("query") ?? "";
    names.push(name);
    const isFailing = failing.has(name);
    await gates.get(name)?.opened;
    if (isFailing) return new Response(null, { status: 500 });
    return Response.json([
      {
        leagueMax: 5,
        ratingMax: 5000,
        totalGamesPlayed: 300,
        currentStats: { rating: 4500, gamesPlayed: 30 },
        previousStats: {},
        members: {
          character: {
            id: names.length,
            accountId: 1,
            battlenetId: 1,
            realm: 1,
            region: "EU",
            name: `${name}#1`,
          },
          account: { id: 1, partition: "GLOBAL", battleTag: `${name}#2` },
          raceGames: { ZERG: 10 },
        },
      },
    ]);
  };
  return { names, gates, failing, fetch };
}

describe("Player search", () => {
  async function renderSearch(path = "/search/players?name=Serral") {
    const api = playerApi();
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(path, context);
    const user = userEvent.setup();
    return {
      api,
      history,
      context,
      submit: async (name: string) => {
        const input = screen.getByRole("searchbox");
        await user.clear(input);
        await user.type(input, `${name}{Enter}`);
      },
    };
  }

  const settled = (context: AppContext) =>
    waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });
  const result = () => byId("search-result-all");

  it("keeps the shown result until the submitted search is loaded", async () => {
    const { api, history, submit } = await renderSearch();
    await screen.findByText("Serral#2");
    const gate = createGate();
    api.gates.set("Maru", gate);

    await submit("Maru");

    await waitFor(() => {
      expect(history.location.href).toBe("/search/players?name=Maru");
    });
    expect(result()).toHaveTextContent("Serral#2");
    expect(
      within(result()).getByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    gate.open();
    expect(await screen.findByText("Maru#2")).toBeInTheDocument();
    expect(result()).not.toHaveTextContent("Serral#2");
  });

  it.each([false, true])(
    "ignores a slower older search (failing: %s)",
    async (isFailing) => {
      const { api, context, submit } = await renderSearch();
      await screen.findByText("Serral#2");
      const gate = createGate();
      api.gates.set("Slow", gate);
      if (isFailing) api.failing.add("Slow");

      await submit("Slow");
      await waitFor(() => {
        expect(api.names).toContain("Slow");
      });
      await submit("Maru");
      await screen.findByText("Maru#2");
      gate.open();
      await settled(context);

      expect(result()).toHaveTextContent("Maru#2");
      expect(result()).not.toHaveTextContent("Slow#2");
      expect(context.requestStatus.getState().error).toBeNull();
    },
  );

  it("shows the previous search on back, without waiting for a slower one", async () => {
    const { api, context, history, submit } = await renderSearch();
    await screen.findByText("Serral#2");
    const gate = createGate();
    api.gates.set("Slow", gate);
    await submit("Slow");
    await waitFor(() => {
      expect(api.names).toContain("Slow");
    });

    history.back();
    await settled(context);
    gate.open();

    expect(history.location.href).toBe("/search/players?name=Serral");
    expect(result()).toHaveTextContent("Serral#2");
  });

  it("searches a resubmitted name again in the same history entry", async () => {
    const { api, history, submit } = await renderSearch();
    await screen.findByText("Serral#2");

    await submit("Serral");

    await waitFor(() => {
      expect(api.names).toEqual(["Serral", "Serral"]);
    });
    expect(history.length).toBe(1);
  });

  it("shows a failure without a result; submitting again retries", async () => {
    const { api, context, submit } = await renderSearch();
    await screen.findByText("Serral#2");
    api.failing.add("Maru");

    await submit("Maru");

    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(result()).toHaveClass("d-none");
    context.requestStatus.dismissError();
    // The dialog holds the focus while it closes.
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    api.failing.clear();
    await submit("Maru");
    expect(await screen.findByText("Maru#2")).toBeInTheDocument();
  });

  it.each([
    ["a failure, retried", "/search/players?name=Maru", "Maru"],
    ["a failure", "/search/players?name=Maru", "Slow"],
    ["an invalid URL", "/search/players?name=%20", "Slow"],
    ["the bare URL", "/search/players", "Slow"],
  ])(
    "doesn't bring back the result from before %s",
    async (_, path, nextName) => {
      const { api, context, history } = await renderSearch();
      await screen.findByText("Serral#2");
      api.failing.add("Maru");
      history.push(path);
      await waitFor(() => {
        expect(result()).toHaveClass("d-none");
      });
      await settled(context);
      api.failing.clear();
      const gate = createGate();
      api.gates.set(nextName, gate);

      history.push(`/search/players?name=${nextName}`);

      expect(
        await within(byId("search")).findByRole("status", {
          name: "Loading...",
          hidden: true,
        }),
      ).toBeInTheDocument();
      expect(result()).toHaveClass("d-none");
      gate.open();
      expect(await screen.findByText(`${nextName}#2`)).toBeInTheDocument();
    },
  );

  it("reports an invalid URL without a request", async () => {
    const { api } = await renderSearch("/search/players?name=%20");

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent("Invalid parameters: name=");
    expect(api.names).toEqual([]);
    expect(result()).toHaveClass("d-none");
  });

  it("doesn't search again when the tab is shown again; the bare URL shows the form only", async () => {
    const { api, context, history } = await renderSearch();
    await screen.findByText("Serral#2");

    context.navigation.navigate("/personal/settings");
    await waitFor(() => {
      expect(byId("personal-settings")).toHaveClass("active");
    });
    expect(result()).toHaveTextContent("Serral#2");
    history.back();
    await settled(context);
    expect(api.names).toEqual(["Serral"]);

    context.navigation.navigate("/search/players");
    await waitFor(() => {
      expect(result()).toHaveClass("d-none");
    });
  });
});

describe("Player search tab", () => {
  it("doesn't link to a searched name; back shows its result", async () => {
    const user = userEvent.setup();
    const api = playerApi();
    const history = await renderApp(
      "/search/players",
      testAppContext({ fetch: api.fetch }),
    );
    await user.type(screen.getByRole("searchbox"), "Serral{Enter}");
    await screen.findByText("Serral#2");

    await user.click(screen.getByRole("tab", { name: "My" }));
    await user.click(screen.getByRole("tab", { name: "Search" }));

    expect(history.location.href).toBe("/search/players");
    expect(screen.getByRole("searchbox")).toHaveValue("Serral");

    history.go(-2);

    expect(await screen.findByText("Serral#2")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/players?name=Serral");
  });
});

describe("Clan search", () => {
  /** Answers with one page of a clan named like the region. */
  function clanApi() {
    const requests: string[] = [];
    const gates = new Map<string, Gate>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.pathname !== "/api/clans") return Response.json([]);
      requests.push(url.search);
      const region = url.searchParams.get("region") ?? "ALL";
      await gates.get(region)?.opened;
      return Response.json(
        url.searchParams.has("after") || url.searchParams.has("before")
          ? { navigation: {}, result: [] }
          : {
              navigation: { after: "next" },
              result: [{ id: 1, tag: `clan${region}`, region: "EU" }],
            },
      );
    };
    return { requests, gates, fetch };
  }

  async function renderClans(path: string, saved: Record<string, string> = {}) {
    const api = clanApi();
    const storage = new MemoryStorage(saved);
    const context = testAppContext({
      fetch: api.fetch,
      settings: new SettingsStore(storage),
    });
    const history = await renderApp(path, context);
    return { api, context, history, storage, user: userEvent.setup() };
  }

  const clanTab = () =>
    within(byId("search-tabs")).getByRole("tab", { name: "Clan" });

  it("loads the default search when the tab is shown", async () => {
    const { api, history, user } = await renderClans("/search/players");
    expect(api.requests).toEqual([]);

    await user.click(clanTab());

    expect(await screen.findByText("clanALL")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans");
    expect(api.requests).toEqual(["?sort=-activeMembers"]);
  });

  it("shows its own loading status, the page stays usable", async () => {
    const { api, history } = await renderClans("/search/clans");
    await screen.findByText("clanALL");
    const pane = byId("search-clan");
    expect(within(pane).queryByRole("status")).toBeNull();
    const gate = createGate();
    api.gates.set("KR", gate);

    history.push("/search/clans?region=KR");

    expect(
      await within(pane).findByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(screen.getByText("clanALL")).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText("clanKR")).toBeInTheDocument();
    expect(within(pane).queryByRole("status")).toBeNull();
  });

  it("opens the saved filters with the tab", async () => {
    const { api, history, user } = await renderClans("/search/players", {
      "clan-search-region": "KR",
    });

    await user.click(clanTab());

    expect(await screen.findByText("clanKR")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans?region=KR");
    expect(screen.getByLabelText("Region")).toHaveValue("KR");
    expect(api.requests).toHaveLength(1);
  });

  it("ignores invalid saved filters", async () => {
    await renderClans("/search/players", {
      "clan-search-avg-mmr-min": "5",
      "clan-search-avg-mmr-max": "4",
    });

    expect(clanTab()).toHaveAttribute("href", "/search/clans");
  });

  it("shows a link's search without saving its filters", async () => {
    const { storage } = await renderClans("/search/clans?region=EU", {
      "clan-search-region": "KR",
    });

    expect(await screen.findByText("clanEU")).toBeInTheDocument();
    expect(screen.getByLabelText("Region")).toHaveValue("EU");
    expect(storage.getItem("clan-search-region")).toBe("KR");
  });

  it("searches only once a changed filter is submitted; back shows the default search", async () => {
    const { api, history, user } = await renderClans("/search/clans");
    await screen.findByText("clanALL");

    await user.selectOptions(screen.getByLabelText("Region"), "KR");
    expect(api.requests).toHaveLength(1);
    await user.click(
      within(byId("form-search-clan")).getByRole("button", { name: "Find" }),
    );
    expect(await screen.findByText("clanKR")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans?region=KR");

    history.back();

    expect(await screen.findByText("clanALL")).toBeInTheDocument();
    expect(screen.getByLabelText("Region")).toHaveValue("");
  });

  it("ignores a slower older search", async () => {
    const { api, context, history } = await renderClans("/search/clans");
    await screen.findByText("clanALL");
    const gate = createGate();
    api.gates.set("KR", gate);

    history.push("/search/clans?region=KR");
    await waitFor(() => {
      expect(api.requests).toHaveLength(2);
    });
    history.push("/search/clans?region=EU");
    await screen.findByText("clanEU");
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });

    expect(screen.queryByText("clanKR")).toBeNull();
    expect(context.requestStatus.getState().error).toBeNull();
  });

  it("shows the end of the list as an empty page leading to the first one", async () => {
    const { history, user } = await renderClans("/search/clans");
    await screen.findByText("clanALL");
    const click = async (name: string) => {
      const [button] = screen.getAllByRole("link", { name });
      if (button === undefined) throw new Error(`no ${name}`);
      await user.click(button);
    };

    await click(">");

    await waitFor(() => {
      expect(screen.queryByText("clanALL")).toBeNull();
    });
    expect(history.location.href).toBe("/search/clans?after=next");
    await click("First");
    expect(await screen.findByText("clanALL")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans");
  });

  it("shows the first page instead of an empty one before it", async () => {
    const { api, history } = await renderClans(
      "/search/clans?region=EU&before=x",
    );

    expect(await screen.findByText("clanEU")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans?region=EU");
    expect(history.length).toBe(1);
    expect(api.requests).toHaveLength(2);
  });

  it("doesn't pull the user back from another tab to the first page", async () => {
    const { api, context, history } = await renderClans("/search/players");
    const gate = createGate();
    api.gates.set("EU", gate);

    history.push("/search/clans?region=EU&before=x");
    await waitFor(() => {
      expect(api.requests).toHaveLength(1);
    });
    history.push("/personal/settings");
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });
    expect(history.location.href).toBe("/personal/settings");

    history.back();
    expect(await screen.findByText("clanEU")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/clans?region=EU");
  });

  it("reports an invalid URL without a request", async () => {
    const { api } = await renderClans("/search/clans?region=XX");

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent("Invalid parameters: region=XX");
    expect(api.requests).toEqual([]);
    expect(byId("search-result-clan-all")).toHaveClass("d-none");
  });
});

describe("Team search", () => {
  /** Answers with a team rated by the league. */
  function teamApi() {
    const requests: string[] = [];
    const gates = new Map<string, Gate>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.pathname !== "/api/teams") return Response.json([]);
      requests.push(url.search);
      const league = url.searchParams.get("league") ?? "";
      await gates.get(league)?.opened;
      return Response.json([
        {
          id: 1,
          rating: league === "GOLD" ? 2500 : 1250,
          wins: 30,
          losses: 20,
          ties: 0,
          divisionId: 1,
          league: { type: 0, queueType: 201, teamType: 0 },
          legacyId: "1.1.1",
          primaryDataUpdated: "2020-01-01T00:00:00Z",
          region: "EU",
          season: 1,
        },
      ]);
    };
    return { requests, gates, fetch };
  }

  const table = () => byId("team-search-teams");

  it("loads the saved filters when the tab is shown", async () => {
    const user = userEvent.setup();
    const api = teamApi();
    const history = await renderApp(
      "/search/players",
      testAppContext({
        fetch: api.fetch,
        settings: new SettingsStore(
          new MemoryStorage({
            "search-team-league": "GOLD",
            "search-team-region": "KR",
          }),
        ),
      }),
    );
    expect(api.requests).toEqual([]);

    await user.click(
      within(byId("search-tabs")).getByRole("tab", { name: "Team" }),
    );

    expect(await within(table()).findByText("2500")).toBeInTheDocument();
    const search = "?queue=LOTV_1V1&league=GOLD&region=KR";
    expect(history.location.href).toBe(`/search/teams${search}`);
    expect(api.requests).toEqual([`${search}&recent=true`]);
    expect(screen.getByLabelText("League")).toHaveValue("GOLD");
  });

  it("opens the default search on the bare route; the form shows the URL's search", async () => {
    const user = userEvent.setup();
    const api = teamApi();
    const storage = new MemoryStorage({ "search-team-league": "MASTER" });
    const history = await renderApp(
      "/search/teams",
      testAppContext({
        fetch: api.fetch,
        settings: new SettingsStore(storage),
      }),
    );
    expect(await within(table()).findByText("1250")).toBeInTheDocument();
    expect(history.location.href).toBe(
      "/search/teams?queue=LOTV_1V1&league=BRONZE",
    );
    expect(history.length).toBe(1);
    expect(screen.getByLabelText("League")).toHaveValue("BRONZE");
    expect(storage.getItem("search-team-league")).toBe("MASTER");

    await user.selectOptions(screen.getByLabelText("League"), "GOLD");
    await user.type(screen.getByLabelText("Wins"), "30");
    expect(api.requests).toHaveLength(1);
    await user.click(
      within(byId("form-search-team")).getByRole("button", { name: "Find" }),
    );

    expect(await within(table()).findByText("2500")).toBeInTheDocument();
    expect(history.location.href).toBe(
      "/search/teams?queue=LOTV_1V1&league=GOLD&winsMin=28&winsMax=30",
    );
    expect(screen.getByLabelText("Wins")).toHaveValue(30);

    history.back();

    expect(await within(table()).findByText("1250")).toBeInTheDocument();
    expect(screen.getByLabelText("League")).toHaveValue("BRONZE");
    expect(screen.getByLabelText("Wins")).toHaveValue(null);
  });

  it("shows its own loading status over the previous result", async () => {
    const api = teamApi();
    const history = await renderApp(
      "/search/teams?queue=LOTV_1V1&league=BRONZE",
      testAppContext({ fetch: api.fetch }),
    );
    await within(table()).findByText("1250");
    const pane = byId("search-team");
    const gate = createGate();
    api.gates.set("GOLD", gate);

    history.push("/search/teams?queue=LOTV_1V1&league=GOLD");

    expect(
      await within(pane).findByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(within(table()).getByText("1250")).toBeInTheDocument();
    gate.open();
    expect(await within(table()).findByText("2500")).toBeInTheDocument();
    expect(within(pane).queryByRole("status")).toBeNull();
  });

  it("reports an invalid URL without a request", async () => {
    const api = teamApi();
    await renderApp(
      "/search/teams?queue=LOTV_1V1&league=WOOD",
      testAppContext({ fetch: api.fetch }),
    );

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent("Invalid parameters: league=WOOD");
    expect(api.requests).toEqual([]);
    expect(table()).toHaveClass("d-none");
  });
});

describe("VOD search", () => {
  /** Two pages of a match on a map named like the race and the page. */
  function vodApi() {
    const requests: string[] = [];
    /** By race and page, e.g. "ZERG 2". */
    const gates = new Map<string, Gate>();
    const failing = new Set<string>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.pathname === "/api/seasons")
        return Response.json([
          { region: "EU", pulseSeasonId: 1, battlenetId: 1 },
        ]);
      if (url.pathname === "/api/maps")
        return Response.json([{ id: 3, name: "Amber Basin LE" }]);
      if (url.pathname !== "/api/matches") return Response.json([]);
      requests.push(url.search);
      const isLast = url.searchParams.has("after");
      const race = url.searchParams.get("race") ?? "ALL";
      const page = `${race} ${isLast ? "2" : "1"}`;
      await gates.get(page)?.opened;
      if (failing.has(page)) return new Response(null, { status: 500 });
      return Response.json({
        navigation: isLast ? {} : { after: "next" },
        result: [
          {
            map: { id: 1, name: `map ${page}` },
            match: {
              id: isLast ? 2 : 1,
              date: isLast ? "2020-01-01T00:00:00Z" : "2020-01-02T00:00:00Z",
              discriminator: page,
              mapId: 1,
              region: "EU",
              type: "_1V1",
              updated: "2020-01-01T00:00:00Z",
            },
            participants: [
              {
                participant: {
                  decision: "WIN",
                  matchId: 1,
                  playerCharacterId: 1,
                },
              },
            ],
          },
        ],
      });
    };
    return { requests, gates, failing, fetch };
  }

  async function renderVods(path: string, saved: Record<string, string> = {}) {
    const api = vodApi();
    const storage = new MemoryStorage(saved);
    const context = testAppContext({
      fetch: api.fetch,
      settings: new SettingsStore(storage),
    });
    const history = await renderApp(path, context);
    return { api, context, history, storage, user: userEvent.setup() };
  }

  const vodTab = () =>
    within(byId("search-tabs")).getByRole("tab", { name: "VOD" });
  const moreButton = () => byId("load-more-matches-vod");

  it("loads the default search when the tab is shown", async () => {
    const { api, history, user } = await renderVods("/search/players");
    expect(api.requests).toEqual([]);

    await user.click(vodTab());

    expect(await screen.findByText("map ALL 1")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/vods");
    expect(api.requests).toEqual(["?vod=true"]);
  });

  it("opens the saved filters with the tab, without a map of another season", async () => {
    const { api, history, user } = await renderVods("/search/players", {
      "vod-search-race": "ZERG",
      "vod-search-duration-min": "5",
      "vod-search-map": "99",
    });
    await waitFor(() => {
      expect(vodTab()).toHaveAttribute(
        "href",
        "/search/vods?race=ZERG&durationMin=5",
      );
    });

    await user.click(vodTab());

    expect(await screen.findByText("map ZERG 1")).toBeInTheDocument();
    expect(history.location.href).toBe("/search/vods?race=ZERG&durationMin=5");
    expect(api.requests).toHaveLength(1);
    expect(new URLSearchParams(api.requests[0]).get("durationMin")).toBe("300");
    expect(screen.getByLabelText("Race (PoV)")).toHaveValue("ZERG");
  });

  it("keeps a saved map of the current season", async () => {
    const { user } = await renderVods("/search/players", {
      "vod-search-map": "3",
    });
    await user.click(vodTab());
    await waitFor(() => {
      expect(screen.getByLabelText("Map")).toHaveValue("3");
    });
    expect(vodTab()).toHaveAttribute("href", "/search/vods?mapId=3");
  });

  it("ignores invalid saved filters", async () => {
    await renderVods("/search/players", {
      "vod-search-rating-min": "5",
      "vod-search-rating-max": "4",
    });

    expect(vodTab()).toHaveAttribute("href", "/search/vods");
  });

  it("shows a link's search without saving its filters; back shows the default search", async () => {
    const { history, storage } = await renderVods("/search/vods", {
      "vod-search-race": "TERRAN",
    });
    expect(await screen.findByText("map ALL 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Race (PoV)")).toHaveValue("");

    history.push("/search/vods?race=ZERG");

    expect(await screen.findByText("map ZERG 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Race (PoV)")).toHaveValue("ZERG");
    expect(storage.getItem("vod-search-race")).toBe("TERRAN");

    history.back();

    expect(await screen.findByText("map ALL 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Race (PoV)")).toHaveValue("");
  });

  it("shows its own loading status over the previous result", async () => {
    const { api, history } = await renderVods("/search/vods");
    await screen.findByText("map ALL 1");
    const pane = byId("search-vod");
    const gate = createGate();
    api.gates.set("ZERG 1", gate);

    history.push("/search/vods?race=ZERG");

    expect(
      await within(pane).findByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(screen.getByText("map ALL 1")).toBeInTheDocument();
    gate.open();
    expect(await screen.findByText("map ZERG 1")).toBeInTheDocument();
    expect(within(pane).queryByRole("status")).toBeNull();
  });

  it("appends the next pages without a history entry until the last one", async () => {
    const { api, history, user } = await renderVods("/search/vods?race=ZERG");
    await screen.findByText("map ZERG 1");
    const gate = createGate();
    api.gates.set("ZERG 2", gate);

    await user.click(moreButton());
    await user.click(moreButton());
    const status = within(byId("search-vod")).getByRole("status", {
      name: "Loading...",
    });
    // The loaded search's container hides other statuses (sc2.css).
    expect(status.closest(".container-loading")).toBeNull();
    gate.open();

    expect(await screen.findByText("map ZERG 2")).toBeInTheDocument();
    expect(screen.getByText("map ZERG 1")).toBeInTheDocument();
    expect(moreButton()).toHaveClass("d-none");
    expect(api.requests).toHaveLength(2);
    expect(history.length).toBe(1);
    expect(history.location.href).toBe("/search/vods?race=ZERG");
  });

  it("keeps the shown matches if the next page fails; the button retries", async () => {
    const { api, user } = await renderVods("/search/vods");
    await screen.findByText("map ALL 1");
    api.failing.add("ALL 2");

    await user.click(moreButton());

    const dialog = await screen.findByRole("dialog", {
      name: "Generation error",
    });
    expect(screen.getByText("map ALL 1")).toBeInTheDocument();
    api.failing.clear();
    await user.click(
      within(dialog).getAllByRole("button", { name: /close/i })[0] as Element,
    );
    await user.click(moreButton());
    expect(await screen.findByText("map ALL 2")).toBeInTheDocument();
  });

  it("shows every loaded page again on back, then refreshes them", async () => {
    const { api, history, user } = await renderVods("/search/vods");
    await screen.findByText("map ALL 1");
    await user.click(moreButton());
    await screen.findByText("map ALL 2");
    history.push("/search/vods?race=ZERG");
    await screen.findByText("map ZERG 1");
    expect(screen.queryByText(/map ALL/)).toBeNull();
    const gate = createGate();
    api.gates.set("ALL 2", gate);

    history.back();

    expect(await screen.findByText("map ALL 2")).toBeInTheDocument();
    expect(
      within(byId("search-vod")).getByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    gate.open();
    await waitFor(() => {
      expect(
        within(byId("search-vod")).queryByRole("status", {
          name: "Loading...",
        }),
      ).toBeNull();
    });
    expect(api.requests).toHaveLength(5);
    expect(screen.getByText("map ALL 1")).toBeInTheDocument();
    expect(screen.getByText("map ALL 2")).toBeInTheDocument();
  });

  it("starts over with the first page when the search is submitted again", async () => {
    const { api, user } = await renderVods("/search/vods");
    await screen.findByText("map ALL 1");
    await user.click(moreButton());
    await screen.findByText("map ALL 2");
    const find = within(byId("search-vod")).getByRole("button", {
      name: "Find",
    });
    await waitFor(() => {
      expect(find).toBeEnabled();
    });

    await user.click(find);

    await waitFor(() => {
      expect(screen.queryByText("map ALL 2")).toBeNull();
    });
    expect(screen.getByText("map ALL 1")).toBeInTheDocument();
    expect(moreButton()).not.toHaveClass("d-none");
    expect(api.requests).toHaveLength(3);
  });

  it("drops a next page and its failure once another search is shown", async () => {
    const { api, context, history, user } = await renderVods("/search/vods");
    await screen.findByText("map ALL 1");
    const gate = createGate();
    api.gates.set("ALL 2", gate);
    api.failing.add("ALL 2");
    await user.click(moreButton());
    await waitFor(() => {
      expect(api.requests).toHaveLength(2);
    });

    history.push("/search/vods?race=ZERG");
    await screen.findByText("map ZERG 1");
    gate.open();
    await user.click(moreButton());

    expect(await screen.findByText("map ZERG 2")).toBeInTheDocument();
    expect(screen.queryByText(/map ALL/)).toBeNull();
    expect(context.requestStatus.getState().error).toBeNull();
  });

  it.each(["race=XX", "durationMin=10&durationMax=5"])(
    "reports the invalid URL %s without a request",
    async (search) => {
      const { api } = await renderVods(`/search/vods?${search}`);

      expect(
        await screen.findByRole("dialog", { name: "Generation error" }),
      ).toHaveTextContent("Invalid parameters:");
      expect(api.requests).toEqual([]);
      expect(byId("search-result-vod-all")).toHaveClass("d-none");
    },
  );
});

describe("Online section", () => {
  const WEEK = "/stats/online?to=1578009600000&period=WEEK";
  const DAY = "/stats/online?to=1578009600000&period=DAY";

  /** Records the requested periods, e.g. "1578009600000/WEEK". */
  function onlineApi() {
    const requests: string[] = [];
    const gates = new Map<string, Gate>();
    const failing = new Set<string>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const [, request] = url.pathname.split("/api/season/state/");
      if (request === undefined) return Response.json([]);
      requests.push(request);
      const period = request.split("/").at(-1) ?? "";
      const isFailing = failing.has(period);
      await gates.get(period)?.opened;
      return isFailing
        ? new Response(null, { status: 500 })
        : Response.json([]);
    };
    return { requests, gates, failing, fetch };
  }

  async function renderOnline(path: string) {
    const api = onlineApi();
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(path, context);
    return { api, context, history, user: userEvent.setup() };
  }

  const charts = () => document.getElementById("online-data");
  const chartsShown = () =>
    waitFor(() => {
      expect(charts()).not.toBeNull();
    });

  it("loads today's week when the tab is shown, with its full URL", async () => {
    const { api, history, user } = await renderOnline("/personal/settings");
    expect(api.requests).toEqual([]);

    await user.click(screen.getByRole("tab", { name: "Online" }));

    await chartsShown();
    const search = defaultOnlineSearch();
    expect(history.location.href).toBe(`/stats/online?${search.toString()}`);
    expect(history.length).toBe(2);
    expect(api.requests).toEqual([`${search.get("to") ?? ""}/WEEK`]);
  });

  it("loads a changed period once it's submitted; back shows the previous one", async () => {
    const { api, history, user } = await renderOnline(WEEK);
    await chartsShown();

    await user.selectOptions(screen.getByLabelText("Period"), "DAY");
    expect(api.requests).toEqual(["1578009600000/WEEK"]);
    await user.click(screen.getByRole("button", { name: "Show" }));

    await waitFor(() => {
      expect(api.requests).toEqual(["1578009600000/WEEK", "1578009600000/DAY"]);
    });
    expect(history.location.href).toBe(DAY);
    expect(history.length).toBe(2);

    history.back();

    await waitFor(() => {
      expect(screen.getByLabelText("Period")).toHaveValue("WEEK");
    });
  });

  it("shows its own loading status over the previous charts, none after a failure", async () => {
    const { api, context, history } = await renderOnline(WEEK);
    await chartsShown();
    const pane = byId("online");
    const gate = createGate();
    api.gates.set("DAY", gate);
    api.failing.add("DAY");

    history.push(DAY);

    expect(
      await within(pane).findByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(charts()).not.toBeNull();
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(charts()).toBeNull();
  });

  it("remembers the period, never the date", async () => {
    const { history, user } = await renderOnline(DAY);
    await chartsShown();

    await user.click(screen.getByRole("tab", { name: "My" }));
    const tab = screen.getByRole("tab", { name: "Online" });
    const search = defaultOnlineSearch();
    search.set("period", "DAY");
    const today = `/stats/online?${search.toString()}`;
    await user.hover(tab);
    expect(tab).toHaveAttribute("href", today);
    await user.click(tab);

    expect(history.location.href).toBe(today);
    expect(screen.getByLabelText("Last day")).toHaveValue(
      currentIsoDateString(),
    );
    expect(screen.getByLabelText("Period")).toHaveValue("DAY");
  });

  it.each([
    ["to=1578009600000", "period (missing)"],
    ["to=1578009600000&period=YEAR", "period=YEAR"],
  ])(
    "reports the invalid URL %s without a request",
    async (search, message) => {
      const { api } = await renderOnline(`/stats/online?${search}`);

      expect(
        await screen.findByRole("dialog", { name: "Generation error" }),
      ).toHaveTextContent(`Invalid parameters: ${message}`);
      expect(api.requests).toEqual([]);
      expect(charts()).toBeNull();
    },
  );
});

describe("Personal section", () => {
  const tabNames = () =>
    within(byId("personal-tabs"))
      .getAllByRole("tab")
      .map((tab) => tab.textContent);

  it("shows the login to anonymous users", async () => {
    const context = testAppContext();
    await renderApp("/personal", context);

    expect(
      within(byId("personal")).getByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
    expect(tabNames()).toEqual(["Login", "Settings"]);
    expect(byId("personal-login")).toHaveClass("active");
    expect(byId("personal-login-tab")).toHaveAttribute("href", "/personal");
  });

  it("shows the settings to anonymous users, the login tab leads back", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/personal", testAppContext());

    await user.click(byId("personal-settings-tab"));

    expect(history.location.href).toBe("/personal/settings");
    expect(byId("personal-settings")).toHaveClass("active");
    expect(
      within(byId("personal-settings")).getByRole("heading", {
        name: "Settings",
      }),
    ).toBeInTheDocument();
    await user.click(byId("personal-login-tab"));
    expect(history.location.href).toBe("/personal");
    expect(byId("personal-login")).toHaveClass("active");
  });

  it("shows the settings as the last tab to signed-in users", async () => {
    const context = testAppContext({
      accountData: testAccountData(),
      fetch: fakeApi().fetch,
    });
    await renderApp("/personal/settings", context);

    expect(tabNames()).toEqual([
      "Ladder",
      "Following",
      "Characters",
      "Account",
      "Settings",
    ]);
    expect(byId("personal-settings")).toHaveClass("active");
    expect(document.getElementById("personal-login")).toBeNull();
  });

  it("shows the following ladder's limit; no reports tab for users", async () => {
    const context = testAppContext({
      accountData: testAccountData(),
      config: testRuntimeConfig({ followingMax: 50 }),
      fetch: fakeApi().fetch,
    });
    await renderApp("/personal/ladder", context);

    expect(byId("personal-following")).toHaveTextContent(
      "You can follow 50 players max.",
    );
    expect(document.getElementById("all-character-reports-tab")).toBeNull();
  });

  it("shows the reports tab with its server values to moderators", async () => {
    const context = testAppContext({
      accountData: testAccountData(),
      config: testRuntimeConfig({
        roles: ["USER", "MODERATOR"],
        characterReportInfo: {
          requiredVotes: 3,
          nextUpdate: "2020-01-02T05:00:00Z",
          modTags: ["Mod#1", "Mod#2"],
        },
      }),
      fetch: fakeApi().fetch,
    });
    await renderApp("/personal/reports", context);

    const pane = byId("all-character-reports");
    expect(pane).toHaveClass("active");
    expect(pane).toHaveTextContent("Votes required: 3");
    expect(pane).toHaveTextContent("Mods: Mod#1, Mod#2");
    expect(byId("all-character-reports-tab")).toHaveTextContent("Reports");
  });
});

describe("Following ladder", () => {
  const PATH = "/personal/ladder";
  const CURRENT = `${PATH}?season=2&queue=LOTV_1V1&teamType=ARRANGED`;
  const FIRST = `${PATH}?${FILTER}`;
  const FIRST_2V2 = `${FIRST.replace("1V1", "2V2")}&region=EU`;

  function season(id: number) {
    return {
      region: "EU",
      pulseSeasonId: id,
      battlenetId: id,
      year: 2020,
      number: id,
      start: `2020-0${String(id)}-01T00:00:00Z`,
      end: `2020-0${String(id + 1)}-01T00:00:00Z`,
    };
  }

  function team(id: number, rating: number, restrictions = false) {
    return {
      id,
      rating,
      wins: 30,
      losses: 20,
      ties: 0,
      divisionId: 1,
      league: { type: 4, queueType: 201, teamType: 0 },
      legacyId: `1.${String(id)}.1`,
      primaryDataUpdated: "2020-01-01T00:00:00Z",
      region: "EU",
      season: 1,
      globalRank: id,
      globalTeamCount: 10,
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
          raceGames: { ZERG: 50 },
          restrictions,
        },
      ],
    };
  }

  /**
   * Seasons 2 (the current one) and 1; the first of four teams has a rating of
   * the format and the season (2V2 of season 1: 2001), the second one cheats.
   */
  function followingApi() {
    /** Requested ladders, e.g. "LOTV_1V1 2". */
    const ladders: string[] = [];
    const requests: string[] = [];
    /** By ladder or path. */
    const gates = new Map<string, Gate>();
    const failing = new Set<string>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      const { pathname, searchParams } = url;
      requests.push(pathname);
      const queue = searchParams.get("queue") ?? "";
      const seasonId = searchParams.get("season") ?? "";
      let key = pathname;
      if (pathname === "/api/my/following/ladder") {
        key = `${queue} ${seasonId}`;
        ladders.push(key);
      }
      const isFailing = failing.has(key);
      await gates.get(key)?.opened;
      if (isFailing) return new Response(null, { status: 500 });
      if (pathname === "/api/seasons")
        return Response.json([season(2), season(1)]);
      if (pathname !== "/api/my/following/ladder") return Response.json([]);
      const rating = (queue === "LOTV_2V2" ? 2000 : 1000) + Number(seasonId);
      return Response.json([
        team(1, rating),
        team(2, 900, true),
        team(3, 800),
        team(4, 700),
      ]);
    };
    return { ladders, requests, gates, failing, fetch };
  }

  async function renderFollowing(path: string, api = followingApi()) {
    const context = testAppContext({
      accountData: testAccountData(),
      fetch: api.fetch,
    });
    const history = await renderApp(path, context);
    return { api, context, history, user: userEvent.setup() };
  }

  const pane = () => byId("personal-following");
  const table = () => byId("following-ladder");
  const rated = (rating: number) =>
    within(table()).findByText(String(rating), { ignore: ".d-none *" });
  const personalTab = (name: string) =>
    within(byId("personal-tabs")).getByRole("tab", { name });
  const mainTab = (id: string) => byId(`${id}-tab`);
  const field = (name: string) => within(pane()).getByLabelText(name);
  const submit = (user: ReturnType<typeof userEvent.setup>) =>
    user.click(within(pane()).getByRole("button", { name: "Show" }));
  const settled = (context: AppContext) =>
    waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });

  it("opens the current season with the tab; top% is the position among the followed teams", async () => {
    const { api, history, user } = await renderFollowing(
      "/personal/characters",
    );

    await user.click(personalTab("Ladder"));

    expect(await rated(1002)).toBeInTheDocument();
    expect(history.location.href).toBe(CURRENT);
    expect(history.length).toBe(2);
    expect(api.ladders).toEqual(["LOTV_1V1 2"]);
    expect(field("Season")).toHaveValue("2");
    const ranks = Array.from(table().querySelectorAll("tbody th"), (cell) =>
      cell.textContent.replace(/\s+/g, " ").trim(),
    );
    expect(ranks).toEqual(["1 (25.00%)", "-", "3 (50.00%)", "4 (75.00%)"]);
  });

  it.each([
    ["bare route", PATH],
    ["full URL", FIRST],
  ])("shows the login only on the %s when signed out", async (_, path) => {
    const api = followingApi();
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(path, context);
    await settled(context);

    expect(history.location.href).toBe(path);
    expect(api.requests).toEqual([]);
    expect(context.requestStatus.getState().error).toBeNull();
  });

  it("shows its loading status while the current season is unknown, an error without it", async () => {
    const api = followingApi();
    const gate = createGate();
    api.gates.set("/api/seasons", gate);
    api.failing.add("/api/seasons");
    const { context, history } = await renderFollowing(PATH, api);

    expect(
      within(pane()).getByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    gate.open();

    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(
      within(pane()).getByRole("status", {
        name: "Failed to load data",
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(history.location.href).toBe(PATH);
    expect(api.ladders).toEqual([]);
  });

  it("shows a submitted filter, again if it's resubmitted; back shows the previous one", async () => {
    const { api, history, user } = await renderFollowing(FIRST);
    expect(await rated(1001)).toBeInTheDocument();

    await user.selectOptions(field("Format"), "LOTV_2V2");
    expect(api.ladders).toHaveLength(1);
    await submit(user);
    expect(await rated(2001)).toBeInTheDocument();
    await submit(user);
    await waitFor(() => {
      expect(api.ladders).toEqual(["LOTV_1V1 1", "LOTV_2V2 1", "LOTV_2V2 1"]);
    });
    expect(history.length).toBe(2);
    history.back();

    expect(await rated(1001)).toBeInTheDocument();
    expect(field("Format")).toHaveValue("LOTV_1V1");
  });

  it("shows its own loading status over the previous teams, none after a failure", async () => {
    const api = followingApi();
    const gate = createGate();
    api.gates.set("LOTV_2V2 1", gate);
    api.failing.add("LOTV_2V2 1");
    const { context, history } = await renderFollowing(FIRST, api);
    expect(await rated(1001)).toBeInTheDocument();

    history.push(FIRST_2V2);

    expect(
      await within(pane()).findByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(table()).toHaveTextContent("1001");
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(table()).toHaveClass("d-none");
  });

  it("ignores a slower older ladder", async () => {
    const api = followingApi();
    const gate = createGate();
    api.gates.set("LOTV_2V2 1", gate);
    api.failing.add("LOTV_2V2 1");
    const { context, history } = await renderFollowing(FIRST_2V2, api);

    history.push(FIRST);
    expect(await rated(1001)).toBeInTheDocument();
    gate.open();
    await settled(context);

    expect(table()).toHaveTextContent("1001");
    expect(context.requestStatus.getState().error).toBeNull();
  });

  it("remembers the filter, never the season", async () => {
    const { api, history, user } = await renderFollowing(FIRST_2V2);
    expect(await rated(2001)).toBeInTheDocument();
    await waitFor(() => {
      expect(field("Season")).toHaveValue("1");
    });
    const current = FIRST_2V2.replace("season=1", "season=2");

    await user.click(personalTab("Account"));
    expect(personalTab("Ladder")).toHaveAttribute("href", PATH);
    await user.hover(personalTab("Ladder"));
    expect(personalTab("Ladder")).toHaveAttribute("href", current);
    history.back();
    await waitFor(() => {
      expect(history.location.href).toBe(FIRST_2V2);
    });
    await user.click(mainTab("search-all"));
    expect(mainTab("personal")).toHaveAttribute("href", PATH);
    await user.click(mainTab("personal"));

    expect(await rated(2002)).toBeInTheDocument();
    expect(history.location.href).toBe(current);
    expect(api.ladders).toEqual(["LOTV_2V2 1", "LOTV_2V2 2"]);
  });

  it("reports an invalid URL without a request", async () => {
    const { api } = await renderFollowing(
      `${PATH}?queue=LOTV_1V1&teamType=ARRANGED`,
    );

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent("Invalid parameters: season (missing)");
    expect(api.ladders).toEqual([]);
    expect(table()).toHaveClass("d-none");
  });
});

describe("Team history", () => {
  const PATH = "/team/history";
  const UID_1 = "201-0-2-1.1.1";
  const UID_2 = "201-0-2-1.2.1";
  const UID_MISSING = "201-0-2-1.9.1";
  const RATINGS: Readonly<Record<string, number>> = {
    [UID_1]: 1001,
    [UID_2]: 1002,
  };
  const url = (...uids: string[]) =>
    `${PATH}?${new URLSearchParams(uids.map((uid) => ["teamLegacyUid", uid])).toString()}`;

  function team(uid: string) {
    const rating = RATINGS[uid] ?? 0;
    return {
      id: rating,
      legacyUid: uid,
      rating,
      wins: 30,
      losses: 20,
      ties: 0,
      divisionId: 1,
      queueType: 201,
      league: { type: 4, queueType: 201, teamType: 0 },
      legacyId: "1.1.1",
      primaryDataUpdated: "2020-01-01T00:00:00Z",
      region: "EU",
      season: 1,
      members: [
        {
          character: {
            id: rating,
            accountId: rating,
            battlenetId: rating,
            name: `player${String(rating)}#1`,
            realm: 1,
            region: "EU",
          },
          account: {
            id: rating,
            battleTag: `tag${String(rating)}#1`,
            partition: "GLOBAL",
          },
          zergGamesPlayed: 50,
        },
      ],
    };
  }

  /** Teams of the uids, except the missing one; their summaries. */
  function teamApi() {
    /** Requested teams and summaries, e.g. "teams 201-0-2-1.1.1". */
    const requests: string[] = [];
    /** By the first uid of the requested teams. */
    const gates = new Map<string, Gate>();
    const failing = new Set<string>();
    const fetch = async (input: RequestInfo | URL): Promise<Response> => {
      const { pathname, searchParams } = new URL(
        input instanceof Request ? input.url : String(input),
      );
      const uids = searchParams.getAll("teamLegacyUid");
      const known = uids.filter((uid) => uid in RATINGS);
      if (pathname === "/api/seasons")
        return Response.json([
          {
            region: "EU",
            pulseSeasonId: 1,
            battlenetId: 1,
            year: 2020,
            number: 1,
            start: "2020-01-01T00:00:00Z",
            end: "2020-02-01T00:00:00Z",
          },
        ]);
      if (pathname === "/api/team-history-summaries") {
        requests.push(`summaries ${uids.join(" ")}`);
        return Response.json(
          known.map((uid) => ({
            staticData: { LEGACY_UID: uid },
            summary: { RATING_MAX: (RATINGS[uid] ?? 0) + 5000 },
          })),
        );
      }
      if (pathname !== "/api/teams" || !searchParams.has("last"))
        return Response.json([]);
      requests.push(`teams ${uids.join(" ")}`);
      const uid = uids[0] ?? "";
      const isFailing = failing.has(uid);
      await gates.get(uid)?.opened;
      return isFailing
        ? new Response(null, { status: 500 })
        : Response.json(known.map(team));
    };
    return { requests, gates, failing, fetch };
  }

  async function renderTeams(path: string, api = teamApi()) {
    const context = testAppContext({ fetch: api.fetch });
    const history = await renderApp(path, context);
    return { api, context, history, user: userEvent.setup() };
  }

  const table = () => byId("team-mmr-teams-table");
  const summary = () => byId("team-mmr-summary-table");
  const maxRating = (uid: string) => String((RATINGS[uid] ?? 0) + 5000);
  const summaryOf = (uid: string) =>
    waitFor(() => within(summary()).getByText(maxRating(uid)));
  const settled = (context: AppContext) =>
    waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });

  it("shows the teams by MMR and their history; switching tabs requests nothing", async () => {
    const { api, context, user } = await renderTeams(url(UID_1, UID_2));
    expect(await summaryOf(UID_1)).toBeInTheDocument();
    await settled(context);
    await waitFor(() => {
      expect(document.title).toBe(
        "1V1, player1002(z) | 1V1, player1001(z) team MMR history - SC2 Pulse",
      );
    });

    await user.click(
      within(byId("team-mmr-tabs")).getByRole("tab", { name: "Teams" }),
    );
    await settled(context);

    expect(
      within(table())
        .getAllByText(/^100\d$/)
        .map((cell) => cell.textContent),
    ).toEqual(["1002", "1001"]);
    expect(api.requests).toEqual([
      `teams ${UID_1} ${UID_2}`,
      `summaries ${UID_1} ${UID_2}`,
    ]);
  });

  it("shows its own loading status over the previous teams, none after a failure", async () => {
    const api = teamApi();
    const gate = createGate();
    api.gates.set(UID_2, gate);
    api.failing.add(UID_2);
    const { context, history } = await renderTeams(url(UID_1), api);
    expect(await summaryOf(UID_1)).toBeInTheDocument();
    await settled(context);
    const parts = [
      "team-mmr-history-loading",
      "team-mmr-summary-table-container",
    ];

    history.push(url(UID_2));

    await waitFor(() => {
      for (const id of parts)
        expect(byId(id)).toHaveClass("loading-in-progress");
    });
    expect(byId("status-generating-fullscreen")).toHaveClass("invisible");
    expect(summary()).toHaveTextContent(maxRating(UID_1));
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });

    for (const id of parts) expect(byId(id)).toHaveClass("loading-error");
    expect(summary()).not.toHaveTextContent(maxRating(UID_1));
    expect(api.requests).toEqual([
      `teams ${UID_1}`,
      `summaries ${UID_1}`,
      `teams ${UID_2}`,
    ]);
    await waitFor(() => {
      expect(document.title).toBe("MMR history - SC2 Pulse");
    });
  });

  it.each([false, true])(
    "ignores slower older teams (failing: %s)",
    async (isFailing) => {
      const api = teamApi();
      const gate = createGate();
      api.gates.set(UID_1, gate);
      if (isFailing) api.failing.add(UID_1);
      const { context, history } = await renderTeams(url(UID_1), api);

      history.push(url(UID_2));
      expect(await summaryOf(UID_2)).toBeInTheDocument();
      gate.open();
      await settled(context);

      expect(summary()).toHaveTextContent(maxRating(UID_2));
      expect(api.requests).not.toContain(`summaries ${UID_1}`);
      expect(context.requestStatus.getState().error).toBeNull();
    },
  );

  it("keeps the shown history after returning to its teams", async () => {
    const api = teamApi();
    const gate = createGate();
    api.gates.set(UID_2, gate);
    const { context, history } = await renderTeams(url(UID_1), api);
    expect(await summaryOf(UID_1)).toBeInTheDocument();

    history.push(url(UID_2));
    await waitFor(() => {
      expect(api.requests).toContain(`teams ${UID_2}`);
    });
    history.back();
    gate.open();
    await waitFor(() => {
      expect(history.location.href).toBe(url(UID_1));
    });
    await settled(context);

    expect(summary()).toHaveTextContent(maxRating(UID_1));
    expect(
      api.requests.filter((request) => request.startsWith("summaries")),
    ).toEqual([`summaries ${UID_1}`]);
  });

  it("shows failed patches in the error dialog, retries them with other teams", async () => {
    const api = teamApi();
    let patchLoads = 0;
    const settings = new SettingsStore(new MemoryStorage());
    settings.set(TEAM_MMR_HISTORY.patches, true);
    const context = testAppContext({
      settings,
      config: testRuntimeConfig({ patchLastBuild: 1 }),
      fetch: (input) => {
        const url = input instanceof Request ? input.url : String(input);
        if (new URL(url).pathname !== "/api/patches") return api.fetch(input);
        patchLoads++;
        return Promise.resolve(new Response(null, { status: 500 }));
      },
    });
    const history = await renderApp(url(UID_1), context);
    await waitFor(() => {
      expect(context.requestStatus.getState().error).toMatch(/^500/);
    });
    expect(patchLoads).toBe(1);

    history.push(url(UID_2));

    await waitFor(() => {
      expect(patchLoads).toBe(2);
    });
  });

  it("shows teams that don't exist as not found, no error dialog", async () => {
    const { context, history } = await renderTeams(url(UID_MISSING));

    expect(
      await screen.findByRole("heading", { name: "404 - NOT FOUND" }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe("404 - Not Found - SC2 Pulse");
    });
    expect(context.requestStatus.getState().error).toBeNull();
    history.push(url(UID_1));

    expect(await summaryOf(UID_1)).toBeInTheDocument();
  });

  it.each([
    [PATH, "Invalid teamLegacyUid count: 0, expected: 1-500"],
    [`${PATH}?teamLegacyUid=x`, "Invalid parameters: teamLegacyUid"],
  ])("reports the invalid URL %s, showing no teams", async (path, message) => {
    const { api, context, history } = await renderTeams(url(UID_1));
    expect(await summaryOf(UID_1)).toBeInTheDocument();
    await settled(context);
    const requested = [...api.requests];

    history.push(path);

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent(message);
    expect(summary()).not.toHaveTextContent(maxRating(UID_1));
    expect(api.requests).toEqual(requested);
  });
});
