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
  type RecordedNavigation,
  type RecordedRequests,
} from "../../core/services/testing/fakes";
import { VERSUS_MATCH_TYPE } from "../../core/settings/keys";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { createVersusController } from "./controller";

const CLAN_1 = { id: 1, tag: "AURA", region: "EU" };
const CLAN_2 = { id: 2, tag: "NRTH", region: "EU" };

// Matches of unknown participants: no team states to check.
function match(date: string): LadderMatch {
  return {
    map: { id: 1, name: "Map" },
    match: {
      date,
      discriminator: "d",
      duration: 600,
      mapId: 1,
      region: "EU",
      type: "_1V1",
      updated: date,
    },
    participants: [
      { participant: { decision: "WIN", matchId: 1, playerCharacterId: 1 } },
    ],
  };
}

const FIRST_PAGE = [
  match("2020-01-03T00:00:00Z"),
  match("2020-01-02T00:00:00Z"),
];
const NEXT_PAGE = [match("2020-01-01T00:00:00Z")];

const server = setupServer();
let requests: string[];
let calls: RecordedRequests;
let navigation: RecordedNavigation;
let settings: SettingsStore;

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
  calls = recordingRequests();
  navigation = recordingNavigation();
  settings = new SettingsStore(new MemoryStorage());
  server.use(
    http.get("*/api/versus/common", ({ request }) => {
      const search = new URL(request.url).searchParams;
      requests.push(`common?${search.toString()}`);
      if (search.get("clan2") === "500")
        return new HttpResponse(null, { status: 500 });
      return HttpResponse.json({
        clansGroup1: [CLAN_1],
        teamsGroup1: [],
        clansGroup2: [CLAN_2],
        teamsGroup2: [],
        summary: { matches: 3, wins: 2, losses: 1 },
        matches: { navigation: {}, result: FIRST_PAGE },
      });
    }),
    http.get("*/api/versus/matches", ({ request }) => {
      const search = new URL(request.url).searchParams;
      requests.push(`matches?${search.toString()}`);
      return HttpResponse.json({ navigation: {}, result: NEXT_PAGE });
    }),
  );
});

function versusController() {
  return createVersusController({
    queryClient: new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    client: createApiClient({
      contextPath: "",
      applicationVersion: "1",
      getCsrfToken: () => undefined,
      fetch: (request) => fetch(request),
    }),
    settings,
    matchBatchSize: 2,
    now: () => 1000,
    runRequest: calls.run,
    navigation,
  });
}

describe("createVersusController", () => {
  const PARAMS = {
    clan1: [1],
    team1: [],
    clan2: [2],
    team2: [],
    matchType: [],
  };

  it("loads the route: the versus, its type stored, no new URL", async () => {
    const controller = versusController();
    const search = new URLSearchParams("clan1=1&clan2=2&matchType=_1V1");
    expect(controller.head(search)).toBeNull();

    await controller.showUrl(
      new URLSearchParams("clan1=1&clan2=2&matchType=_1V1"),
    );

    expect(requests).toEqual(["common?clan1=1&clan2=2&type=_1V1"]);
    expect(calls.calls).toEqual(["begin", "success"]);
    expect(navigation.calls).toEqual([]);
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("_1V1");
    expect(controller.getState().shown).toMatchObject({
      matches: FIRST_PAGE,
      more: true,
      loadedAt: 1000,
    });
    expect(controller.head(search)).toEqual({
      title: "[AURA] VS [NRTH]",
      description: "Head-to-head matches of [AURA] VS [NRTH].",
    });
  });

  it("skips the route of the shown versus", async () => {
    const controller = versusController();
    await controller.open(PARAMS);

    await controller.showUrl(new URLSearchParams("clan1=1&clan2=2"));

    expect(requests).toEqual(["common?clan1=1&clan2=2"]);
  });

  it("opens a versus, then shows its route", async () => {
    const controller = versusController();

    await controller.open(PARAMS);

    expect(navigation.calls).toEqual(["push: /versus?clan1=1&clan2=2"]);
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("all");
  });

  it("shows invalid routes in the error dialog without requests", async () => {
    const controller = versusController();

    await controller.showUrl(
      new URLSearchParams("clan1=x&team1=1&matchType=1v1"),
    );

    expect(calls.calls).toEqual([
      "begin",
      "error: Invalid parameters: clan1=x, team1=1, matchType=1v1",
    ]);
    await controller.showUrl(new URLSearchParams("clan1=1"));
    expect(calls.calls.at(-1)).toBe(
      "error: Invalid parameters: clan2 or team2 (missing)",
    );
    expect(requests).toEqual([]);
  });

  it("shows failures in the error dialog and keeps the shown versus and URL", async () => {
    const controller = versusController();
    await controller.open(PARAMS);

    await controller.open({ ...PARAMS, clan2: [500] });

    expect(calls.calls).toHaveLength(4);
    expect(calls.calls[3]).toMatch(/^error: /);
    expect(navigation.calls).toEqual(["push: /versus?clan1=1&clan2=2"]);
    expect(controller.getState().shown?.params).toEqual(PARAMS);
  });

  it("opens the shown versus with a new match type", async () => {
    const controller = versusController();
    await controller.showUrl(
      new URLSearchParams("clan1=1&clan2=2&matchType=_1V1"),
    );

    await controller.changeMatchType("all");

    expect(requests.at(-1)).toBe("common?clan1=1&clan2=2");
    expect(navigation.calls).toEqual(["push: /versus?clan1=1&clan2=2"]);
    expect(controller.getState().shown?.params.matchType).toEqual([]);
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("all");
  });

  it("appends the matches after the last one until a batch isn't full", async () => {
    const controller = versusController();
    await controller.showUrl(new URLSearchParams("clan1=1&clan2=2"));

    await controller.loadMoreMatches();

    expect(requests.at(-1)).toBe(
      "matches?clan1=1&clan2=2&dateCursor=2020-01-02T00%3A00%3A00Z" +
        "&typeCursor=_1V1&mapCursor=1&regionCursor=EU&discriminatorCursor=d",
    );
    expect(calls.calls).toEqual(["begin", "success", "begin", "success"]);
    expect(navigation.calls).toEqual([]);
    expect(controller.getState().shown).toMatchObject({
      matches: [...FIRST_PAGE, ...NEXT_PAGE],
      more: false,
    });
  });

  it("keeps the shown versus after returning to its URL during a slower open", async () => {
    const gate = createGate();
    const controller = versusController();
    await controller.showUrl(new URLSearchParams("clan1=1&clan2=2"));
    server.use(
      http.get("*/api/versus/common", async () => {
        await gate.opened;
        return HttpResponse.json({ matches: { navigation: {}, result: [] } });
      }),
    );

    const older = controller.open({ ...PARAMS, clan2: [3] });
    await controller.showUrl(new URLSearchParams("clan1=1&clan2=2"));
    gate.open();
    await older;

    expect(controller.getState().shown?.params).toEqual(PARAMS);
    expect(navigation.calls).toEqual([]);
  });

  it.each(["clan1=1&clan2=500", "clan1=x&clan2=2"])(
    "shows no versus if the route %s fails",
    async (route) => {
      const controller = versusController();
      await controller.showUrl(new URLSearchParams("clan1=1&clan2=2"));

      await controller.showUrl(new URLSearchParams(route));

      expect(calls.calls.at(-1)).toMatch(/^error: /);
      expect(controller.getState().shown).toBeNull();
    },
  );
});
