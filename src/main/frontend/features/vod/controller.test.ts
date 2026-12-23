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
import {
  createGate,
  recordingNavigation,
  recordingRequests,
} from "../../core/services/testing/fakes";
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
let calls: string[];
let urls: string[];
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

beforeEach(() => {
  requests = [];
  pages = new Map([
    ["", { result: [match(1), match(2)], after: "page2" }],
    ["page2", { result: [match(3)], after: null }],
  ]);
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
  const recorded = recordingRequests();
  const navigation = recordingNavigation("/search/vods");
  calls = recorded.calls;
  urls = navigation.calls;
  return createVodSearchController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client,
    runRequest: recorded.run,
    navigation,
  });
}

function matchIds(vod: ReturnType<typeof controller>) {
  return vod.getState().shown?.matches.map((shown) => shown.match.id);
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
    expect(calls).toEqual(["begin", "success"]);
    expect(urls).toEqual([
      "push: /search/vods?race=ZERG&ratingMax=4000&durationMin=5&mapId=3" +
        "&includeSubOnly=true",
    ]);
  });

  it("searches the URL unless it's shown; a URL without filters shows the form only", async () => {
    const vod = controller();

    await vod.showUrl(new URLSearchParams());
    await vod.showUrl(new URLSearchParams("ratingMin=3000"));
    await vod.showUrl(new URLSearchParams("ratingMin=3000&other=1"));

    expect(requests).toHaveLength(1);
    expect(urls).toEqual([]);
  });

  it("appends next pages without URLs until the server has no next one", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams("ratingMin=3000"));
    calls.length = 0;

    await vod.showMore();

    expect(requests[1]?.get("after")).toBe("page2");
    expect(requests[1]?.get("ratingMin")).toBe("3000");
    expect(matchIds(vod)).toEqual([1, 2, 3]);
    expect(vod.getState().shown?.next).toBeNull();
    expect(calls).toEqual(["begin", "success"]);
  });

  it("drops a next page that arrives after a new search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    const more = vod.showMore();
    const search = vod.show(new URLSearchParams("race=TERRAN"));

    await Promise.all([more, search]);

    expect(vod.getState().shown?.params.race).toBe("TERRAN");
    expect(matchIds(vod)).toEqual([1, 2]);
  });

  it("reports invalid parameters without a request and keeps the shown search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    calls.length = 0;

    await vod.show(new URLSearchParams("durationMin=10&durationMax=5"));

    expect(requests).toHaveLength(1);
    expect(calls).toEqual([
      "begin",
      "error: Invalid parameters: durationMax=5",
    ]);
    expect(matchIds(vod)).toEqual([1, 2]);
  });

  it("reports a team participant without its team state and keeps the shown search", async () => {
    const vod = controller();
    await vod.show(new URLSearchParams());
    calls.length = 0;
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

    expect(calls).toEqual([
      "begin",
      "error: No team state of character 7 in match 4",
    ]);
    expect(matchIds(vod)).toEqual([1, 2]);
  });

  describe("with an older, slower search", () => {
    function slowZerg() {
      const gate = createGate();
      server.use(
        http.get(MATCHES_URL, async ({ request }) => {
          const search = new URL(request.url).searchParams;
          if (search.get("race") === "ZERG") await gate.opened;
          return HttpResponse.json({ result: [match(1)], navigation: {} });
        }),
      );
      return gate;
    }

    it("keeps the newer result and URL", async () => {
      const gate = slowZerg();
      const vod = controller();

      const older = vod.show(new URLSearchParams("race=ZERG"));
      await vod.show(new URLSearchParams("race=TERRAN"));
      gate.open();
      await older;

      expect(vod.getState().shown?.params.race).toBe("TERRAN");
      expect(urls).toEqual(["push: /search/vods?race=TERRAN"]);
    });

    it("keeps the shown result after returning to its URL", async () => {
      const gate = slowZerg();
      const vod = controller();
      await vod.showUrl(new URLSearchParams("race=TERRAN"));

      const older = vod.show(new URLSearchParams("race=ZERG"));
      await vod.showUrl(new URLSearchParams("race=TERRAN"));
      gate.open();
      await older;

      expect(vod.getState().shown?.params.race).toBe("TERRAN");
      expect(urls).toEqual([]);
    });
  });

  it.each(["race=TERRAN", "durationMin=10&durationMax=5"])(
    "shows no result if the URL %s fails",
    async (url) => {
      const vod = controller();
      await vod.showUrl(new URLSearchParams("race=ZERG"));
      server.use(
        http.get(MATCHES_URL, () => new HttpResponse(null, { status: 500 })),
      );

      await vod.showUrl(new URLSearchParams(url));

      expect(calls.at(-1)).toMatch(/^error: /);
      expect(vod.getState().shown).toBeNull();
    },
  );
});
