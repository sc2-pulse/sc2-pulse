import {
  createBrowserHistory,
  createMemoryHistory,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, onTestFinished } from "vitest";
import type { PageShown } from "../core/browser/documentHead";
import { SERVER_CONSTANTS } from "../core/config/serverConstants";
import { groupIds } from "../core/domain/group";
import { createGate } from "../core/services/testing/fakes";
import { parseRouteData } from "../core/queries/routeData";
import { defaultOnlineSearch } from "../features/online";
import { AppProviders, type AppContext } from "./AppProviders";
import { seedRouteData } from "./routeDataSeeds";
import { createAppRouter } from "./router";
import { testAccountData, testAppContext } from "./testing/appContext";

async function renderApp(
  path: string,
  context: AppContext = testAppContext(),
  previousPaths: readonly string[] = [],
) {
  const history = createMemoryHistory({
    initialEntries: [...previousPaths, path],
  });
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

function mainTabs() {
  const tabs = document.getElementById("main-tabs");
  if (tabs === null) throw new Error("No main tabs");
  return tabs;
}

function mainTab(name: string | RegExp) {
  return within(mainTabs()).getByRole("tab", { name });
}

/** The bare online route opens today's week. */
const ONLINE_URL = `/stats/online?${defaultOnlineSearch().toString()}`;

function selectedMainTabs() {
  return within(mainTabs())
    .getAllByRole("tab")
    .filter((tab) => tab.getAttribute("aria-selected") === "true")
    .map((tab) => tab.id);
}

function pane(id: string) {
  const element = document.getElementById(id);
  if (element === null) throw new Error(`No pane ${id}`);
  return element;
}

describe("AppLayout", () => {
  it("renders the legacy main tabs", async () => {
    await renderApp("/");

    expect(mainTabs()).toHaveAttribute("role", "tablist");
    expect(mainTabs()).toHaveClass(
      "nav",
      "nav-pills",
      "nav-fill",
      "nav-pills-main",
    );
    expect(mainTab("Stats")).toHaveAttribute("href", "/");
    expect(mainTab("Online")).toHaveAttribute("href", "/stats/online");
    expect(mainTab("Search")).toHaveAttribute("href", "/search/players");
    expect(mainTab("My")).toHaveAttribute("href", "/personal");
    expect(within(mainTabs()).getAllByRole("tab")).toHaveLength(4);
  });

  it.each([
    ["/", "stats-tab", "stats"],
    ["/ladder/race?season=1", "stats-tab", "stats"],
    ["/stats/match-up?season=1", "stats-tab", "stats"],
    ["/stats/online", "online-tab", "online"],
    ["/search/clans", "search-all-tab", "search-all"],
    ["/personal/settings", "personal-tab", "personal"],
  ])("shows the section of %s", async (path, tabId, paneId) => {
    await renderApp(path);

    expect(selectedMainTabs()).toEqual([tabId]);
    expect(pane(paneId)).toHaveClass("tab-pane", "active", "show");
    expect(
      document.querySelectorAll(".tab-content-main > .active"),
    ).toHaveLength(1);
  });

  it("shows no main tab on the team history page", async () => {
    await renderApp("/team/history?teamLegacyUid=201-0-2-1.1.1");

    expect(selectedMainTabs()).toEqual([]);
    expect(pane("team-mmr")).toHaveClass("active");
  });

  it("keeps the teams in the team history tab links", async () => {
    const user = userEvent.setup();
    const history = await renderApp(
      "/team/history?teamLegacyUid=201-0-2-1.1.1",
    );
    const tabs = within(pane("team-mmr-tabs"));

    expect(tabs.getByRole("tab", { name: "History" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(tabs.getByRole("tab", { name: "Teams" })).toHaveAttribute(
      "href",
      "/team/history/teams?teamLegacyUid=201-0-2-1.1.1",
    );

    await user.click(tabs.getByRole("tab", { name: "Teams" }));

    expect(history.location.href).toBe(
      "/team/history/teams?teamLegacyUid=201-0-2-1.1.1",
    );
    expect(pane("team-mmr-teams")).toHaveClass("active");
    expect(tabs.getByRole("tab", { name: "History" })).toHaveAttribute(
      "href",
      "/team/history?teamLegacyUid=201-0-2-1.1.1",
    );
  });

  it.each([
    ["/search?name=Serral", "/search/players?name=Serral"],
    ["/stats", ONLINE_URL],
  ])("replaces %s with its first tool", async (path, replaced) => {
    const history = await renderApp(path);

    expect(history.location.href).toBe(replaced);
    expect(history.length).toBe(1);
  });

  it.each([
    ["/#online", ONLINE_URL],
    ["/#settings", "/personal/settings"],
    ["/?utm=1#search-clan", "/search/clans?utm=1"],
    [
      "/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED#stats-race",
      "/ladder/race?season=1&queue=LOTV_1V1&teamType=ARRANGED",
    ],
    ["/character/1#player-stats-matches", "/character/1/matches"],
  ])(
    "replaces the legacy tab hash of %s with its route",
    async (path, target) => {
      const history = await renderApp(path);

      expect(history.location.href).toBe(target);
      expect(history.length).toBe(1);
    },
  );

  it("keeps other fragments", async () => {
    const history = await renderApp("/personal/settings#top");

    expect(history.location.href).toBe("/personal/settings#top");
  });

  it("keeps the anonymous personal page, the login", async () => {
    const history = await renderApp("/personal");

    expect(history.location.href).toBe("/personal");
    expect(selectedMainTabs()).toEqual(["personal-tab"]);
  });

  it("replaces the signed-in personal page with the characters", async () => {
    const history = await renderApp(
      "/personal",
      testAppContext({ accountData: testAccountData("Kestrel#123") }),
    );

    expect(history.location.href).toBe("/personal/characters");
    expect(mainTab(/Kestrel#123/)).toBeInTheDocument();
  });

  it("hides the section under an overlay, keeping it active", async () => {
    await renderApp("/character/1/matches");

    expect(selectedMainTabs()).toEqual([]);
    expect(document.querySelector(".tab-content-main")).toHaveClass("d-none");
    expect(pane("stats")).toHaveClass("active");
    expect(screen.getByRole("heading", { level: 1, hidden: true })).toHaveClass(
      "d-none",
    );
  });

  it("leads a main tab back to its section's last URL", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/search/clans?region=EU");

    await user.click(mainTab("Online"));

    expect(history.location.href).toBe(ONLINE_URL);
    expect(selectedMainTabs()).toEqual(["online-tab"]);
    expect(mainTab("Search")).toHaveAttribute(
      "href",
      "/search/clans?region=EU",
    );

    await user.click(mainTab("Search"));

    expect(history.location.href).toBe("/search/clans?region=EU");
    expect(history.length).toBe(3);
  });

  it("keeps the scroll position on navigation", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/personal/settings");
    window.scrollTo(0, 500);

    await user.click(mainTab("Online"));
    await waitFor(() => {
      expect(pane("online")).toHaveClass("active");
    });
    history.back();
    await waitFor(() => {
      expect(pane("personal-settings")).toHaveClass("active");
    });

    expect(window.scrollY).toBe(500);
  });

  it.each([
    ["hover", () => userEvent.hover(mainTab("Online"))],
    [
      "touch",
      () => userEvent.pointer({ keys: "[TouchA>]", target: mainTab("Online") }),
    ],
    [
      "focus",
      () =>
        act(async () => {
          mainTab("Online").focus();
          await Promise.resolve();
        }),
    ],
  ])("links to today's online stats on %s", async (_, point) => {
    await renderApp("/personal/settings");
    expect(mainTab("Online")).toHaveAttribute("href", "/stats/online");

    await point();

    await waitFor(() => {
      expect(mainTab("Online")).toHaveAttribute("href", ONLINE_URL);
    });
  });

  it("leaves a modified click to the browser", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/");

    await user.keyboard("{Control>}");
    await user.click(mainTab("Online"));
    await user.keyboard("{/Control}");

    expect(history.location.href).toBe("/");
  });

  it("prefixes links with the context path", async () => {
    const context = testAppContext({
      config: { ...testAppContext().config, contextPath: "/sc2" },
    });
    const history = createMemoryHistory({
      initialEntries: ["/sc2/personal/settings"],
    });
    const router = createAppRouter(context, history);
    await router.load();
    render(
      <AppProviders context={context}>
        <RouterProvider router={router} />
      </AppProviders>,
    );

    expect(await screen.findByRole("tab", { name: "Online" })).toHaveAttribute(
      "href",
      "/sc2/stats/online",
    );
    expect(selectedMainTabs()).toEqual(["personal-tab"]);
    expect(screen.getByRole("link", { name: /SC2 Pulse/ })).toHaveAttribute(
      "href",
      "/sc2/",
    );
  });
});

const CHARACTER = {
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

// The overlay header's close button (the footer has one too).
function headerClose(overlayId: string): HTMLElement {
  const [button] = within(pane(overlayId)).getAllByRole("button", {
    name: "Close",
  });
  if (button === undefined) throw new Error("No close button");
  return button;
}

// Answers the character view's requests; others fail.
function overlayContext(): AppContext {
  return testAppContext({
    fetch: (input) => {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        "http://localhost",
      );
      const json = (body: unknown) =>
        Promise.resolve(Response.json(body, { status: 200 }));
      if (url.pathname === "/api/characters")
        return url.searchParams.get("characterId") === "500"
          ? Promise.resolve(new Response(null, { status: 500 }))
          : json([CHARACTER]);
      if (url.pathname.startsWith("/api/character/report/list"))
        return json([]);
      if (url.pathname === "/api/user/mods/tags") return json(["Mod#1"]);
      if (url.pathname === "/api/entities")
        return json({
          characters: [],
          clans: [{ id: 1, tag: "AURA", region: "EU" }],
          proPlayers: [],
          accounts: [],
        });
      return Promise.resolve(new Response(null, { status: 404 }));
    },
  });
}

describe("AppLayout overlays", () => {
  it("shows a character over the last section, closing returns to it", async () => {
    const user = userEvent.setup();
    const context = overlayContext();
    const history = await renderApp("/personal/settings", context);

    act(() => {
      context.character.open(1);
    });

    expect(await screen.findByText("Kestrel")).toBeInTheDocument();
    expect(history.location.href).toBe("/character/1");
    expect(document.getElementById("player-info")).toHaveClass(
      "modal",
      "no-popup",
    );
    expect(document.querySelector(".tab-content-main")).toHaveClass("d-none");
    expect(selectedMainTabs()).toEqual([]);

    await user.click(headerClose("player-info"));

    await waitFor(() => {
      expect(history.location.href).toBe("/personal/settings");
    });
    await waitFor(() => {
      expect(document.getElementById("player-info")).toBeNull();
    });
    expect(selectedMainTabs()).toEqual(["personal-tab"]);
  });

  it("doesn't show the last character under the URL of a failed one", async () => {
    const context = overlayContext();
    const history = await renderApp("/character/1", context, [
      "/character/500",
    ]);
    expect(await screen.findByText("Kestrel")).toBeInTheDocument();

    history.back();

    expect(
      await screen.findByRole("dialog", { name: "Generation error" }),
    ).toBeInTheDocument();
    expect(history.location.href).toBe("/character/500");
    expect(screen.queryByText("Kestrel")).toBeNull();
    expect(context.character.shownCharacter()).toBeNull();
    expect(
      within(pane("player-stats-mmr")).getAllByLabelText("Failed to load data"),
    ).not.toEqual([]);
  });

  it.each([
    ["/character/1", "/personal/settings", "Kestrel"],
    ["/group?clanId=1", "/personal/settings", "[AURA]"],
    ["/search/players?name=Kestrel", "/search/players?name=other", "Kestrel"],
  ])(
    "shows only the error if %s fails when it's shown again",
    async (path, otherPath, text) => {
      let isFailing = false;
      const context = testAppContext({
        fetch: (input) => {
          const url = new URL(
            input instanceof Request ? input.url : String(input),
          );
          if (isFailing)
            return Promise.resolve(new Response(null, { status: 500 }));
          if (url.pathname === "/api/entities")
            return Promise.resolve(
              Response.json({ clans: [{ id: 1, tag: "AURA", region: "EU" }] }),
            );
          return Promise.resolve(
            Response.json(
              url.pathname === "/api/characters" &&
                url.searchParams.get("query") !== "other"
                ? [CHARACTER]
                : [],
            ),
          );
        },
      });
      const history = await renderApp(path, context);
      expect(await screen.findAllByText(text)).not.toEqual([]);
      history.push(otherPath);
      await waitFor(() => {
        expect(screen.queryAllByText(text)).toEqual([]);
      });

      isFailing = true;
      history.back();

      expect(
        await screen.findAllByLabelText("Failed to load data"),
      ).not.toEqual([]);
      expect(screen.queryAllByText(text)).toEqual([]);
    },
  );

  it("loads the shown character again when it's opened again", async () => {
    const requests: string[] = [];
    const gate = createGate();
    const context = testAppContext({
      fetch: async (input) => {
        const url = new URL(
          input instanceof Request ? input.url : String(input),
        );
        const path = url.pathname + url.search;
        if (path !== "/api/characters?characterId=1") return Response.json([]);
        requests.push(path);
        if (requests.length > 1) await gate.opened;
        return Response.json([CHARACTER]);
      },
    });
    const history = await renderApp("/character/1/links", context);
    expect(await screen.findByText("Kestrel")).toBeInTheDocument();
    expect(requests).toHaveLength(1);

    act(() => {
      context.character.open(1, "links");
    });

    await waitFor(() => {
      expect(requests).toHaveLength(2);
    });
    expect(screen.queryByText("Kestrel")).toBeNull();
    expect(context.requestStatus.getState().blocking).toBe(0);
    gate.open();
    expect(await screen.findByText("Kestrel")).toBeInTheDocument();
    expect(requests).toHaveLength(2);
    expect(history.length).toBe(1);
  });

  it("loads the shown group again when it's opened again", async () => {
    let requests = 0;
    const gate = createGate();
    const context = testAppContext({
      fetch: async (input) => {
        const url = new URL(
          input instanceof Request ? input.url : String(input),
        );
        if (url.pathname !== "/api/entities") return Response.json([]);
        if (++requests > 1) await gate.opened;
        return Response.json({ clans: [{ id: 1, tag: "AURA", region: "EU" }] });
      },
    });
    const history = await renderApp("/group/teams?clanId=1", context);
    const title = () => document.getElementById("group-title");
    await waitFor(() => {
      expect(title()).toHaveTextContent("[AURA]");
    });

    act(() => {
      context.group.open(groupIds({ clanId: [1] }));
    });

    await waitFor(() => {
      expect(requests).toBe(2);
    });
    expect(history.location.href).toBe("/group?clanId=1");
    expect(title()).toBeEmptyDOMElement();
    expect(
      within(pane("group-group")).getByLabelText("Loading..."),
    ).toBeInTheDocument();
    expect(context.requestStatus.getState().blocking).toBe(0);
    gate.open();
    await waitFor(() => {
      expect(title()).toHaveTextContent("[AURA]");
    });
    expect(requests).toBe(2);
  });

  it("closes a directly loaded overlay to the home route", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/character/1", overlayContext());
    expect(await screen.findByText("Kestrel")).toBeInTheDocument();

    await user.click(headerClose("player-info"));

    await waitFor(() => {
      expect(history.location.href).toBe("/");
    });
    expect(pane("stats")).toHaveClass("active");
  });

  it("links the character tabs to their routes", async () => {
    const user = userEvent.setup();
    const history = await renderApp("/character/1/matches", overlayContext());
    const tabs = within(pane("player-stats-tabs"));

    expect(tabs.getByRole("tab", { name: "Matches" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(tabs.getByRole("tab", { name: "MMR" })).toHaveAttribute(
      "href",
      "/character/1",
    );
    expect(tabs.getByRole("tab", { name: "Links" })).toHaveAttribute(
      "href",
      "/character/1/links",
    );

    await user.click(tabs.getByRole("tab", { name: "Teams" }));

    expect(history.location.href).toBe("/character/1/teams");
  });

  it("keeps the group's ids in its tab links", async () => {
    await renderApp("/group/teams?clanId=1", overlayContext());
    const tabs = within(pane("group-tabs"));

    expect(tabs.getByRole("tab", { name: "Teams" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(tabs.getByRole("tab", { name: "Group" })).toHaveAttribute(
      "href",
      "/group?clanId=1",
    );
    expect(tabs.getByRole("tab", { name: "Clan" })).toHaveAttribute(
      "href",
      "/group/clan-history?clanId=1",
    );
  });

  it("opens the report dialog from the character's footer", async () => {
    const user = userEvent.setup();
    await renderApp("/character/1", overlayContext());
    expect(await screen.findByText("Kestrel")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Report" }));

    const dialog = await screen.findByRole("dialog", { name: "Report player" });
    expect(await within(dialog).findByText("Mod#1")).toBeInTheDocument();
  });
});

describe("AppLayout heads", () => {
  // Answers the character view's requests; the character 2 doesn't exist.
  function headContext(characterRequests: string[] = []): AppContext {
    return testAppContext({
      fetch: (input) => {
        const url = new URL(
          input instanceof Request ? input.url : String(input),
          "http://localhost",
        );
        const json = (body: unknown) =>
          Promise.resolve(Response.json(body, { status: 200 }));
        if (url.pathname === "/api/characters") {
          characterRequests.push(url.search);
          return url.searchParams.get("characterId") === "1"
            ? json([CHARACTER])
            : Promise.resolve(new Response(null, { status: 404 }));
        }
        if (url.pathname.startsWith("/api/character/report/list"))
          return json([]);
        return Promise.resolve(new Response(null, { status: 404 }));
      },
    });
  }

  function recordPagesShown(): {
    readonly pages: PageShown[];
    readonly titles: string[];
  } {
    const pages: PageShown[] = [];
    const titles: string[] = [];
    const listener = (event: Event) => {
      const page = (event as CustomEvent<PageShown>).detail;
      pages.push(page);
      titles.push(page.title);
    };
    document.addEventListener(SERVER_CONSTANTS.pageShownEvent, listener);
    onTestFinished(() => {
      document.removeEventListener(SERVER_CONSTANTS.pageShownEvent, listener);
    });
    return { pages, titles };
  }

  it("keeps the title in sync and reports client navigations only", async () => {
    const shown = recordPagesShown();
    const history = await renderApp("/personal/settings", headContext());
    await waitFor(() => {
      expect(document.title).toBe("Settings - SC2 Pulse");
    });

    history.push("/search/clans");

    await waitFor(() => {
      expect(document.title).toBe("Clan search - SC2 Pulse");
    });
    expect(shown.titles).toEqual(["Clan search - SC2 Pulse"]);
  });

  it("reports the final URL and the previous page of client navigations", async () => {
    const shown = recordPagesShown();
    const initialUrl = window.location.href;
    window.history.replaceState(null, "", "/personal/settings");
    const history = createBrowserHistory();
    onTestFinished(() => {
      history.destroy();
      window.history.replaceState(null, "", initialUrl);
    });
    const context = headContext();
    const router = createAppRouter(context, history);
    await router.load();
    render(
      <AppProviders context={context}>
        <RouterProvider router={router} />
      </AppProviders>,
    );
    await waitFor(() => {
      expect(document.title).toBe("Settings - SC2 Pulse");
    });

    history.push("/character/1/teams?a=b");
    await waitFor(() => {
      expect(shown.pages).toHaveLength(1);
    });
    // Redirects to the players tab.
    history.push("/search");
    await waitFor(() => {
      expect(shown.pages).toHaveLength(2);
    });

    const { origin } = window.location;
    expect(shown.pages).toEqual([
      {
        location: `${origin}/character/1/teams?a=b`,
        referrer: `${origin}/personal/settings`,
        title: "Kestrel(#123) Teams - SC2 Pulse",
      },
      {
        location: `${origin}/search/players`,
        referrer: `${origin}/character/1/teams?a=b`,
        title: "Player search - SC2 Pulse",
      },
    ]);
  });

  it.each([
    [
      "/ladder",
      "stats",
      "1V1 MMR Ladder, 2020 season 1 (2) (02/2020) - SC2 Pulse",
    ],
    ["/personal/ladder", "personal", "Personal ladder - SC2 Pulse"],
  ])(
    "reports the bare route %s once it opened the current season",
    async (path, section, title) => {
      const shown = recordPagesShown();
      const gate = createGate();
      const context = testAppContext({
        accountData: testAccountData(),
        fetch: async (input) => {
          const { pathname } = new URL(
            input instanceof Request ? input.url : String(input),
          );
          if (pathname === "/api/teams")
            return Response.json({ result: [], navigation: {} });
          if (pathname !== "/api/seasons") return Response.json([]);
          await gate.opened;
          return Response.json([
            {
              region: "EU",
              pulseSeasonId: 2,
              battlenetId: 2,
              year: 2020,
              number: 1,
              start: "2020-01-01T00:00:00Z",
              end: "2020-02-01T00:00:00Z",
            },
          ]);
        },
      });
      const history = await renderApp("/personal/settings", context);
      await waitFor(() => {
        expect(document.title).toBe("Settings - SC2 Pulse");
      });

      history.push(path);
      await waitFor(() => {
        expect(pane(section)).toHaveClass("active");
      });
      expect(shown.titles).toEqual([]);
      gate.open();

      await waitFor(() => {
        expect(document.title).toBe(title);
      });
      expect(history.location.search).toContain("season=2");
      expect(shown.titles).toEqual([title]);
    },
  );

  it("reports a page with data once its title is final", async () => {
    const shown = recordPagesShown();
    const history = await renderApp("/personal/settings", headContext());

    history.push("/character/1/teams");

    await waitFor(() => {
      expect(shown.titles).toEqual(["Kestrel(#123) Teams - SC2 Pulse"]);
    });
    expect(document.title).toBe("Kestrel(#123) Teams - SC2 Pulse");
  });

  it.each(["/nope", "/ladder/nope", "/character/1/nope"])(
    "shows the unknown path %s as not found, loading nothing",
    async (path) => {
      const context = headContext();
      await renderApp(path, context);

      expect(
        await screen.findByRole("heading", { name: "404 - NOT FOUND" }),
      ).toBeInTheDocument();
      expect(selectedMainTabs()).toEqual([]);
      await waitFor(() => {
        expect(document.title).toBe("404 - Not Found - SC2 Pulse");
      });
      expect(context.requestStatus.getState()).toMatchObject({
        pending: 0,
        error: null,
      });
    },
  );

  it("shows a missing character as not found, no error dialog", async () => {
    await renderApp("/character/2", headContext());

    expect(
      await screen.findByRole("heading", { name: "404 - NOT FOUND" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => {
      expect(document.title).toBe("404 - Not Found - SC2 Pulse");
    });
  });

  it("serves the first load from the server's route data", async () => {
    const requests: string[] = [];
    const context = headContext(requests);
    // The block as the shell embeds it.
    const data = parseRouteData(
      JSON.stringify({
        loadedAt: 1000,
        character: { search: "characterId=1", body: [CHARACTER] },
      }),
    );
    if (data === null) throw new Error("Invalid route data");
    seedRouteData(context, data);

    await renderApp("/character/1", context);

    expect(await screen.findByText("Kestrel")).toBeInTheDocument();
    expect(requests.filter((search) => search === "?characterId=1")).toEqual(
      [],
    );
  });

  it("shows the server's teams of a team history without requesting them", async () => {
    const search = "teamLegacyUid=201-0-2-1.1.1";
    const requests: string[] = [];
    const context = testAppContext({
      fetch: (input) => {
        const url = new URL(
          input instanceof Request ? input.url : String(input),
        );
        requests.push(url.pathname + url.search);
        return Promise.resolve(Response.json([]));
      },
    });
    const data = parseRouteData(
      JSON.stringify({
        loadedAt: Date.parse("2020-01-02T00:00:00Z"),
        lastTeams: {
          search,
          body: [
            {
              id: 1,
              legacyUid: "201-0-2-1.1.1",
              rating: 1234,
              wins: 1,
              losses: 1,
              ties: 0,
              divisionId: 1,
              queueType: 201,
              league: { type: 0, queueType: 201, teamType: 0 },
              legacyId: "1.1.1",
              primaryDataUpdated: "2020-01-01T00:00:00Z",
              region: "EU",
              season: 1,
              lastPlayed: "2020-01-01T00:00:00Z",
              members: [CHARACTER.members],
            },
          ],
        },
      }),
    );
    if (data === null) throw new Error("Invalid route data");
    seedRouteData(context, data);

    await renderApp(`/team/history/teams?${search}`, context);

    const teams = pane("team-mmr-teams");
    expect(await within(teams).findByText("1234")).toBeInTheDocument();
    expect(teams).toHaveTextContent("1 day");
    expect(requests.filter((request) => request.includes("last="))).toEqual([]);
    // Its tab loads the MMR history.
    const isHistoryRequested = () =>
      requests.some((request) => request.startsWith("/api/team-histories"));
    expect(isHistoryRequested()).toBe(false);
    await userEvent.click(
      within(pane("team-mmr-tabs")).getByRole("tab", { name: "History" }),
    );
    await waitFor(() => {
      expect(isHistoryRequested()).toBe(true);
    });
  });
});
