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
