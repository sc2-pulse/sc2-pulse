import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { testRuntimeConfig } from "../../core/config/testing/runtimeConfig";
import { currentIsoDateString } from "../../core/time/clock";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createGate, type Gate } from "../../core/services/testing/fakes";
import { defaultOnlineSearch } from "../../features/online";
import { AppProviders, type AppContext } from "../AppProviders";
import { createAppRouter } from "../router";
import { testAccountData, testAppContext } from "../testing/appContext";

const FILTER = "season=1&queue=LOTV_1V1&teamType=ARRANGED";

/** The ladder form's season list, loaded with the form like legacy. */
const SEASONS = "/api/seasons?v=1";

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
  it("shows the filters only on the bare route", async () => {
    const api = fakeApi();
    const context = testAppContext({ fetch: api.fetch });
    await renderApp("/", context);

    expect(byId("form-ladder")).toHaveClass("collapse", "show");
    expect(byId("generated-info-all")).toHaveClass("d-none");
    expect(api.requests.filter((url) => url !== SEASONS)).toEqual([]);
  });

  it("loads a ladder URL with its stats and links the stats tabs to its filter", async () => {
    const api = fakeApi();
    const context = testAppContext({ fetch: api.fetch });
    await renderApp(`/ladder/race?${FILTER}`, context);

    await waitFor(() => {
      expect(byId("generated-info-all")).not.toHaveClass("d-none");
    });
    expect(api.requests).toContain(
      `/api/teams?${FILTER}&region=US&region=EU&region=KR&region=CN` +
        "&league=BRONZE&league=SILVER&league=GOLD&league=PLATINUM" +
        "&league=DIAMOND&league=MASTER&league=GRANDMASTER&sort=-rating",
    );
    const tabs = within(byId("stats-tabs"));
    expect(tabs.getByRole("tab", { name: "Race" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(tabs.getByRole("tab", { name: "Ladder" })).toHaveAttribute(
      "href",
      `/ladder?${FILTER}`,
    );
    expect(tabs.getByRole("tab", { name: "Match-up" })).toHaveAttribute(
      "href",
      `/stats/match-up?${FILTER}`,
    );
    expect(byId("stats-race")).toHaveClass("active");
  });

  it("shows invalid URL parameters in the error dialog, loading nothing", async () => {
    const api = fakeApi();
    const context = testAppContext({ fetch: api.fetch });
    await renderApp(`/ladder?${FILTER}&sort=wins`, context);

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toHaveTextContent("Invalid parameters: sort=wins");
    expect(byId("error-generation-text")).toHaveClass("text-danger");
    expect(api.requests.filter((url) => url !== SEASONS)).toEqual([]);
  });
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

    context.navigation.navigate("/settings");
    await waitFor(() => {
      expect(byId("settings")).toHaveClass("active");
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

    await user.click(screen.getByRole("tab", { name: "Settings" }));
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
    history.push("/settings");
    gate.open();
    await waitFor(() => {
      expect(context.requestStatus.getState().pending).toBe(0);
    });
    expect(history.location.href).toBe("/settings");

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
    expect(
      within(byId("search-vod")).getByRole("status", { name: "Loading..." }),
    ).toBeInTheDocument();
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
    const { api, history, user } = await renderOnline("/settings");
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

    await user.click(screen.getByRole("tab", { name: "Settings" }));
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
  it("shows the login to anonymous users", async () => {
    const context = testAppContext();
    await renderApp("/personal", context);

    expect(
      within(byId("personal")).getByRole("heading", { name: "Log in" }),
    ).toBeInTheDocument();
    expect(document.getElementById("personal-tabs")).toBeNull();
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
