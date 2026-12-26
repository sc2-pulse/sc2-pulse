import {
  createMemoryHistory,
  RouterProvider,
  type RouterHistory,
} from "@tanstack/react-router";
import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppProviders, type AppContext } from "./AppProviders";
import { createAppRouter } from "./router";
import { MemoryStorage } from "../core/settings/storage";
import { SCROLL_POSITIONS_KEY, setupRouteScroll } from "./routeScroll";
import { testAppContext } from "./testing/appContext";
import { createGate, type Gate } from "../core/services/testing/fakes";

const TEAMS = "/search/teams?queue=LOTV_1V1&league=BRONZE";

let scrolled: string[];
let removals: (() => void)[];
let storage: MemoryStorage;

beforeEach(() => {
  scrolled = [];
  removals = [];
  storage = new MemoryStorage();
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
  ) {
    scrolled.push(this.id);
  });
});

afterEach(() => {
  for (const remove of removals) remove();
  vi.restoreAllMocks();
  window.scrollTo(0, 0);
});

// Answers the team search; other requests fail.
function context(): AppContext {
  return testAppContext({
    fetch: (input) => {
      const url = new URL(
        input instanceof Request ? input.url : String(input),
        "http://localhost",
      );
      return Promise.resolve(
        url.pathname === "/api/teams"
          ? Response.json([], { status: 200 })
          : new Response(null, { status: 404 }),
      );
    },
  });
}

async function renderApp(
  history: RouterHistory,
  ctx: AppContext = context(),
): Promise<AppContext> {
  const router = createAppRouter(ctx, history);
  removals.push(setupRouteScroll(router, ctx.requestStatus, storage));
  // Rendering loads the route, like mountApp: only then are redirects followed.
  render(
    <AppProviders context={ctx}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  await waitFor(() => {
    expect(document.getElementById("main-tabs")).not.toBeNull();
  });
  return ctx;
}

const at = (path: string) => createMemoryHistory({ initialEntries: [path] });

async function settled(ctx: AppContext): Promise<void> {
  await waitFor(() => {
    expect(ctx.requestStatus.getState().pending).toBe(0);
  });
}

describe("route scroll", () => {
  it("scrolls a loaded URL's results into view", async () => {
    await settled(await renderApp(at(TEAMS)));

    await waitFor(() => {
      expect(scrolled).toEqual(["team-search-container"]);
    });
  });

  describe("with teams", () => {
    const OTHER_TEAMS = TEAMS.replace("BRONZE", "SILVER");
    /** The shown teams' text at every scroll. */
    let shownTeams: (string | null)[];
    /** The next requests wait for it. */
    let gate: Gate | undefined;
    let isFailing: boolean;
    let requestCount: number;

    beforeEach(() => {
      shownTeams = [];
      gate = undefined;
      isFailing = false;
      requestCount = 0;
      vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(
        function (this: Element) {
          shownTeams.push(this.querySelector("td.rating")?.textContent ?? null);
        },
      );
    });

    // One team, its rating is the request's number.
    const teamsContext = () =>
      testAppContext({
        fetch: async (input) => {
          const { url } = new Request(input);
          if (new URL(url).pathname !== "/api/teams")
            return new Response(null, { status: 404 });
          const rating = ++requestCount;
          await gate?.opened;
          if (isFailing) return new Response(null, { status: 500 });
          return Response.json([
            {
              id: rating,
              rating,
              wins: 1,
              losses: 1,
              ties: 0,
              divisionId: 1,
              league: { type: 0, queueType: 201, teamType: 0 },
              legacyId: "1.1.1",
              region: "EU",
              season: 1,
            },
          ]);
        },
      });

    // The view renders before the page scrolls: relies on the order in which
    // TanStack Query notifies the views and the query cache's subscribers.
    it("scrolls once the view shows the new content", async () => {
      gate = createGate();
      const ctx = await renderApp(at(TEAMS), teamsContext());
      await waitFor(() => {
        expect(ctx.requestStatus.getState().awaited).toBe(1);
      });
      expect(shownTeams).toEqual([]);

      gate.open();
      await settled(ctx);

      expect(shownTeams).toEqual(["1"]);
    });

    it("scrolls to older content at once, not again when it's refreshed", async () => {
      const ctx = await renderApp(at(TEAMS), teamsContext());
      await settled(ctx);
      ctx.navigation.navigate(OTHER_TEAMS);
      await waitFor(() => {
        expect(shownTeams).toEqual(["1", "2"]);
      });
      await settled(ctx);
      gate = createGate();

      ctx.navigation.navigate(TEAMS);
      await waitFor(() => {
        expect(shownTeams).toEqual(["1", "2", "1"]);
      });
      expect(ctx.requestStatus.getState().pending).toBe(1);
      gate.open();
      await settled(ctx);

      expect(document.querySelector("td.rating")).toHaveTextContent("3");
      expect(shownTeams).toHaveLength(3);
    });

    it("scrolls to a failed load", async () => {
      isFailing = true;
      await settled(await renderApp(at(TEAMS), teamsContext()));

      expect(shownTeams).toEqual([null]);
    });
  });

  it("doesn't scroll a route without parameters, also if it opens its default search", async () => {
    const history = at("/search/teams");
    await settled(await renderApp(history));

    expect(history.location.search).toBe("?queue=LOTV_1V1&league=BRONZE");
    expect(scrolled).toEqual([]);
  });

  it("scrolls in-app links to new content, not to content shown again", async () => {
    const ctx = await renderApp(at("/personal/settings"));

    ctx.navigation.navigate(TEAMS);
    await waitFor(() => {
      expect(scrolled).toEqual(["team-search-container"]);
    });
    ctx.navigation.navigate("/personal/settings");
    ctx.navigation.navigate(TEAMS);
    await settled(ctx);

    expect(scrolled).toEqual(["team-search-container"]);
  });

  it("leaves the scroll of an opened view to the view", async () => {
    const ctx = await renderApp(at("/personal/settings"));

    ctx.navigation.show(
      "/search/teams",
      new URLSearchParams("queue=LOTV_1V1&league=BRONZE"),
    );
    await settled(ctx);

    expect(scrolled).toEqual([]);
  });

  it("scrolls to a submitted form's result, also if its URL is shown", async () => {
    const ctx = await renderApp(at("/search/teams"));

    ctx.navigation.submit(TEAMS);
    await waitFor(() => {
      expect(scrolled).toEqual(["team-search-container"]);
    });
    ctx.navigation.submit(TEAMS);

    await waitFor(() => {
      expect(scrolled).toEqual([
        "team-search-container",
        "team-search-container",
      ]);
    });
  });

  it("scrolls to a submitted form's result without parameters", async () => {
    const ctx = await renderApp(at("/search/clans"));

    ctx.navigation.submit("/search/clans");

    await waitFor(() => {
      expect(scrolled).toEqual(["search-result-clan-all"]);
    });
  });

  it("doesn't scroll to a tab's content", async () => {
    const history = at("/personal/settings");
    const ctx = await renderApp(history);

    ctx.navigation.navigate(TEAMS, false, false);
    await waitFor(() => {
      expect(history.location.pathname).toBe("/search/teams");
    });
    await settled(ctx);

    expect(scrolled).toEqual([]);
  });

  it("restores the position on back", async () => {
    const history = at("/personal/settings");
    const ctx = await renderApp(history);
    window.scrollTo(0, 500);

    ctx.navigation.navigate("/stats/online");
    await waitFor(() => {
      expect(history.location.pathname).toBe("/stats/online");
    });
    window.scrollTo(0, 0);
    history.back();

    await waitFor(() => {
      expect(window.scrollY).toBe(500);
    });
  });

  it("restores a reloaded entry's position", async () => {
    const history = at(TEAMS);
    storage.setItem(
      SCROLL_POSITIONS_KEY,
      JSON.stringify([[history.location.state.__TSR_key, 300]]),
    );

    await settled(await renderApp(history));

    await waitFor(() => {
      expect(window.scrollY).toBe(300);
    });
    expect(scrolled).toEqual([]);
  });
});
