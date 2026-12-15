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
import type { LadderMatch } from "../../core/queries/matches";
import { createVodSearchController } from "./controller";

const MATCHES_URL = "*/api/matches";

function match(id: number): LadderMatch {
  return {
    map: { id: 1, name: "Amber Basin LE" },
    match: {
      id,
      date: `2020-01-01T00:${String(10 + id)}:00Z`,
      discriminator: String(id),
      mapId: 1,
      region: "EU",
      type: "_1V1",
      updated: "2020-01-01T00:00:00Z",
    },
    participants: [],
  };
}

const server = setupServer();
let legacyCalls: string[];
let requests: URLSearchParams[];
/** Pages by `after` cursor ("" for the first one). */
let pages: Map<string, { result: LadderMatch[]; after: string | null }>;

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
  pages = new Map([
    ["", { result: [match(1), match(2)], after: "page2" }],
    ["page2", { result: [match(3)], after: null }],
  ]);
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
    http.get(MATCHES_URL, ({ request }) => {
      const search = new URL(request.url).searchParams;
      requests.push(search);
      const page = pages.get(search.get("after") ?? "");
      return HttpResponse.json({
        result: page?.result ?? [],
        navigation: { after: page?.after ?? null },
      });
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
  return createVodSearchController(
    new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    client,
  );
}

function matchIds(vod: ReturnType<typeof controller>) {
  return vod.getShown()?.matches.map((shown) => shown.match.id);
}

describe("createVodSearchController", () => {
  it("requests the applied filters, durations in seconds, and writes them to the URL in minutes", async () => {
    const vod = controller();

    await vod.show(
      new URLSearchParams(
        "race=ZERG&raceVersus=&ratingMin=&ratingMax=4000" +
          "&durationMin=5&durationMax=&mapId=3&includeSubOnly=true",
      ),
    );

    expect([...(requests[0] ?? [])].sort()).toEqual(
      [
        ["vod", "true"],
        ["race", "ZERG"],
        ["ratingMax", "4000"],
        ["durationMin", "300"],
        ["mapId", "3"],
        ["includeSubOnly", "true"],
      ].sort(),
    );
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "push: ?race=ZERG&ratingMax=4000&durationMin=5&mapId=3" +
        "&includeSubOnly=true&type=vod-search#search-vod",
    ]);
  });

  it("appends next pages without history entries until the server has no next one", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams("ratingMin=3000"));
    legacyCalls = [];

    await vod.showMore();

    expect(requests[1]?.get("after")).toBe("page2");
    expect(requests[1]?.get("ratingMin")).toBe("3000");
    expect(matchIds(vod)).toEqual([1, 2, 3]);
    expect(vod.getShown()?.next).toBeNull();
    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS"]);
  });

  it("drops a next page that arrives after a new search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    const more = vod.showMore();
    const search = vod.show(new URLSearchParams("race=TERRAN"));

    await Promise.all([more, search]);

    expect(vod.getShown()?.params.race).toBe("TERRAN");
    expect(matchIds(vod)).toEqual([1, 2]);
  });

  it("reports invalid parameters without a request and keeps the shown search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    legacyCalls = [];

    await vod.show(new URLSearchParams("durationMin=10&durationMax=5"));

    expect(requests).toHaveLength(1);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: durationMax=5",
    ]);
    expect(matchIds(vod)).toEqual([1, 2]);
  });

  it("reports a team participant without its team state and keeps the shown search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    legacyCalls = [];
    pages.set("", {
      result: [
        {
          ...match(4),
          participants: [
            {
              participant: {
                decision: "WIN",
                matchId: 4,
                playerCharacterId: 7,
              },
              team: {
                id: 7,
                rating: 3000,
                wins: 1,
                losses: 0,
                ties: 0,
                divisionId: 1,
                league: { type: 4, queueType: 201, teamType: 0 },
                legacyId: "1.7.1",
                primaryDataUpdated: "2020-01-01T00:00:00Z",
                region: "EU",
                season: 1,
              },
            },
          ],
        },
      ],
      after: null,
    });

    await vod.show(new URLSearchParams("race=ZERG"));

    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: No team state of character 7 in match 4",
    ]);
    expect(matchIds(vod)).toEqual([1, 2]);
  });
});
