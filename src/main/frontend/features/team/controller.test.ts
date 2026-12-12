import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { createApiClient } from "../../core/api/client";
import type { LadderTeam } from "../../core/queries/teams";
import { createTeamSearchController } from "./controller";

const TEAMS_URL = "*/api/teams";
const LOADED_AT = 1_000_000;
const TEAM: LadderTeam = {
  id: 1,
  rating: 1250,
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

const server = setupServer();
let legacyCalls: string[];
let requests: string[];

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", {
    isHistorical: false,
    currentSearchParams: "",
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    updateApplicationVersion: () => legacyCalls.push("version"),
  });
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
    updateActiveTabs: () => undefined,
  });
  server.use(
    http.get(TEAMS_URL, ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json([TEAM]);
    }),
  );
});

function controller() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  return createTeamSearchController(
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    client,
    () => LOADED_AT,
  );
}

describe("team search controller", () => {
  it("searches recent teams by the form's fuzzy filters and records the search in legacy history", async () => {
    const search = controller();
    let notified = 0;
    search.subscribe(() => {
      notified++;
    });

    await search.showForm(
      new URLSearchParams(
        "queue=LOTV_1V1&league=BRONZE&race=ZERG&region=&rating=1250&wins=",
      ),
    );

    expect(requests).toEqual([
      "?queue=LOTV_1V1&league=BRONZE&race=ZERG&ratingMin=1200&ratingMax=1300" +
        "&recent=true",
    ]);
    expect(search.getShown()).toEqual({
      params: {
        queue: "LOTV_1V1",
        league: "BRONZE",
        race: "ZERG",
        region: null,
        ratingMin: 1200,
        ratingMax: 1300,
        winsMin: null,
        winsMax: null,
      },
      teams: [TEAM],
      loadedAt: LOADED_AT,
    });
    expect(notified).toBe(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "push: ?queue=LOTV_1V1&league=BRONZE&race=ZERG&ratingMin=1200" +
        "&ratingMax=1300&type=team-search#search-team",
    ]);
  });

  it("searches a link's filters", async () => {
    const search = controller();

    await search.showUrl(
      new URLSearchParams(
        "queue=LOTV_2V2&league=GOLD&region=US&winsMin=1&winsMax=3" +
          "&recent=true&type=team-search",
      ),
    );

    expect(requests).toEqual([
      "?queue=LOTV_2V2&league=GOLD&region=US&winsMin=1&winsMax=3&recent=true",
    ]);
    expect(legacyCalls).toContain(
      "push: ?queue=LOTV_2V2&league=GOLD&region=US&winsMin=1&winsMax=3" +
        "&type=team-search#search-team",
    );
  });

  it.each([
    [
      "link",
      (search: ReturnType<typeof controller>) =>
        search.showUrl(new URLSearchParams("queue=LOTV_1V1&league=WOOD")),
      "error: Invalid parameters: league=WOOD",
    ],
    [
      "form",
      (search: ReturnType<typeof controller>) =>
        search.showForm(
          new URLSearchParams("queue=LOTV_1V1&league=BRONZE&rating=1e5"),
        ),
      "error: Invalid parameters: rating=1e5",
    ],
  ])(
    "reports an invalid %s without a request and keeps the shown search",
    async (_, show, error) => {
      const search = controller();
      await search.showForm(
        new URLSearchParams("queue=LOTV_1V1&league=BRONZE"),
      );
      const shown = search.getShown();
      requests = [];
      legacyCalls = [];

      await show(search);

      expect(requests).toEqual([]);
      expect(search.getShown()).toBe(shown);
      expect(legacyCalls).toEqual(["BEGIN", error]);
    },
  );

  it("reports failed requests", async () => {
    server.use(
      http.get(TEAMS_URL, () => new HttpResponse(null, { status: 500 })),
    );
    const search = controller();

    await search.showForm(new URLSearchParams("queue=LOTV_1V1&league=BRONZE"));

    expect(search.getShown()).toBeNull();
    expect(legacyCalls[0]).toBe("BEGIN");
    expect(legacyCalls[1]).toMatch(/^error: /);
    expect(legacyCalls).toHaveLength(2);
  });
});
