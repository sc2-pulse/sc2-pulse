import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { testRuntimeConfig } from "../../core/config/testing/runtimeConfig";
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

  it("remembers every tool's URL", async () => {
    const user = userEvent.setup();
    const api = fakeApi();
    const context = testAppContext({ fetch: api.fetch });
    await renderApp("/search/players?name=Serral", context);
    const tabs = within(byId("search-tabs"));

    await user.click(tabs.getByRole("tab", { name: "Clan" }));

    expect(tabs.getByRole("tab", { name: "Player" })).toHaveAttribute(
      "href",
      "/search/players?name=Serral",
    );
    expect(byId("search-clan")).toHaveClass("active");
    expect(byId("search-team")).toHaveClass("container-loading");
  });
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
