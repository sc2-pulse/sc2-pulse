// The versus route: its URL's versus, loaded by the route.

import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createGate, type Gate } from "../core/services/testing/fakes";
import { AppProviders } from "./AppProviders";
import { createAppRouter } from "./router";
import { testAppContext } from "./testing/appContext";

const TAGS: Readonly<Record<string, string>> = {
  1: "AURA",
  2: "NRTH",
  3: "WEST",
};

/** The clans of the ids; unknown ones are left out, like the server's. */
function clans(ids: readonly string[]) {
  return ids.flatMap((id) => {
    const tag = TAGS[id];
    return tag === undefined ? [] : [{ id: Number(id), tag, region: "EU" }];
  });
}

/** The app at the path. The wins are the number of the request. */
async function renderVersus(path: string) {
  const requests: string[] = [];
  const state: { gate: Gate | null; isFailing: boolean } = {
    gate: null,
    isFailing: false,
  };
  const context = testAppContext({
    fetch: async (input) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.pathname !== "/api/versus/common") return Response.json([]);
      const wins = requests.push(url.search);
      const { gate, isFailing } = state;
      await gate?.opened;
      if (isFailing) return new Response(null, { status: 500 });
      return Response.json({
        clansGroup1: clans(url.searchParams.getAll("clan1")),
        teamsGroup1: [],
        clansGroup2: clans(url.searchParams.getAll("clan2")),
        teamsGroup2: [],
        summary: { matches: wins, wins, losses: 0 },
        matches: { navigation: {}, result: [] },
      });
    },
  });
  const history = createMemoryHistory({ initialEntries: [path] });
  const router = createAppRouter(context, history);
  await router.load();
  render(
    <AppProviders context={context}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return {
    context,
    history,
    requests,
    hold: () => {
      const gate = createGate();
      state.gate = gate;
      return gate.open;
    },
    fail: () => {
      state.isFailing = true;
    },
  };
}

const wins = () => document.getElementById("versus-result-1");

async function shownWins(expected: string) {
  await waitFor(() => {
    expect(wins()).toHaveTextContent(expected);
  });
}

describe("versus route", () => {
  it("loads its URL once, with a local status and its title", async () => {
    const app = await renderVersus("/versus?clan1=1&clan2=2&matchType=_1V1");

    await shownWins("1");

    expect(app.requests).toEqual(["?clan1=1&clan2=2&type=_1V1"]);
    await waitFor(() => {
      expect(document.title).toContain("[AURA] VS [NRTH]");
    });
  });

  it("keeps the shown versus until another match type is loaded", async () => {
    const user = userEvent.setup();
    const app = await renderVersus("/versus?clan1=1&clan2=2");
    await shownWins("1");
    const open = app.hold();

    await user.selectOptions(screen.getByLabelText("Type"), "_1V1");

    await waitFor(() => {
      expect(app.requests.at(-1)).toBe("?clan1=1&clan2=2&type=_1V1");
    });
    expect(app.history.location.href).toBe(
      "/versus?clan1=1&clan2=2&matchType=_1V1",
    );
    expect(screen.getByLabelText("Type")).toHaveValue("_1V1");
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    expect(app.context.requestStatus.getState().blocking).toBe(0);
    expect(wins()).toHaveTextContent("1");
    open();
    await shownWins("2");
    expect(app.requests).toHaveLength(2);
  });

  it.each([
    ["another versus", [3], "/versus?clan1=3&clan2=2"],
    ["the shown versus again", [1], "/versus?clan1=1&clan2=2"],
  ])("starts empty when it opens %s", async (_, clan1, href) => {
    const app = await renderVersus("/versus?clan1=1&clan2=2");
    await shownWins("1");
    const open = app.hold();

    act(() => {
      app.context.versus.open({
        clan1,
        team1: [],
        clan2: [2],
        team2: [],
        matchType: [],
      });
    });

    await waitFor(() => {
      expect(app.requests).toHaveLength(2);
    });
    expect(app.history.location.href).toBe(href);
    expect(wins()).toBeNull();
    expect(screen.getByLabelText("Loading...")).toBeInTheDocument();
    open();
    await shownWins("2");
    expect(app.requests).toHaveLength(2);
  });

  it("shows only the error if another match type fails", async () => {
    const user = userEvent.setup();
    const app = await renderVersus("/versus?clan1=1&clan2=2");
    await shownWins("1");
    app.fail();

    await user.selectOptions(screen.getByLabelText("Type"), "_1V1");

    expect(
      await screen.findByLabelText("Failed to load data"),
    ).toBeInTheDocument();
    expect(wins()).toBeNull();
    expect(app.context.requestStatus.getState().error).toMatch(/^500/);
  });

  it("shows the not-found view if a group doesn't exist", async () => {
    await renderVersus("/versus?clan1=1&clan2=9");

    await waitFor(() => {
      expect(document.title).toMatch(/not found/i);
    });
    expect(document.getElementById("versus-modal")).toBeNull();
  });

  it.each([
    ["/versus", "clan1 or team1 (missing), clan2 or team2 (missing)"],
    ["/versus?clan1=x&clan2=2&matchType=1v1", "clan1=x, matchType=1v1"],
  ])("reports the invalid parameters of %s", async (path, message) => {
    const app = await renderVersus(path);

    await waitFor(() => {
      expect(app.context.requestStatus.getState().error).toBe(
        `Invalid parameters: ${message}`,
      );
    });
    expect(app.requests).toEqual([]);
    expect(screen.queryByLabelText("Type")).toBeNull();
  });
});
