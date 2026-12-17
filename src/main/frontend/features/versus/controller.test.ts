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
let legacyCalls: string[];
let requests: string[];
let session: Record<string, unknown>;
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

// The legacy globals the bridge drives.
beforeEach(() => {
  legacyCalls = [];
  requests = [];
  settings = new SettingsStore(new MemoryStorage());
  session = {
    isHistorical: false,
    currentSearchParams: "",
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    onError: () => undefined,
    updateApplicationVersion: () => legacyCalls.push("version"),
  };
  Reflect.set(globalThis, "STATUS", {
    BEGIN: "BEGIN",
    SUCCESS: "SUCCESS",
    ERROR: "ERROR",
  });
  Reflect.set(globalThis, "Session", session);
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: (_: object, __: string, url: string) =>
      legacyCalls.push(`push: ${url}`),
  });
  Reflect.set(globalThis, "BootstrapUtil", {
    showModal: (id: string) => {
      legacyCalls.push(`show: ${id}`);
      return Promise.resolve();
    },
  });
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
  });
}

describe("createVersusController", () => {
  it("opens a link: the versus, its type stored, history, the modal", async () => {
    const controller = versusController();
    expect(controller.title()).toBe("Versus");

    await controller.showUrl(
      new URLSearchParams("type=versus&clan1=1&clan2=2&matchType=_1V1&m=1"),
    );

    expect(requests).toEqual(["common?clan1=1&clan2=2&type=_1V1"]);
    expect(legacyCalls).toEqual([
      "BEGIN",
      "SUCCESS",
      "push: ?type=versus&m=1&clan1=1&clan2=2&matchType=_1V1#versus",
      "show: versus-modal",
    ]);
    expect(session["currentSearchParams"]).toBe(
      "type=versus&clan1=1&clan2=2&matchType=_1V1",
    );
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("_1V1");
    expect(controller.getState().shown).toMatchObject({
      matches: FIRST_PAGE,
      more: true,
      loadedAt: 1000,
    });
    expect(controller.title()).toBe("[AURA] VS [NRTH]");
  });

  it("opens without a history entry while legacy restores history", async () => {
    session["isHistorical"] = true;
    const controller = versusController();

    await controller.open({
      clan1: [1],
      team1: [],
      clan2: [2],
      team2: [],
      matchType: [],
    });

    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS", "show: versus-modal"]);
    expect(session["currentSearchParams"]).toBe("type=versus&clan1=1&clan2=2");
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("all");
  });

  it("shows invalid links in the error dialog without requests", async () => {
    const controller = versusController();

    await controller.showUrl(
      new URLSearchParams("type=versus&clan1=x&team1=1&matchType=1v1"),
    );

    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: clan1=x, team1=1, matchType=1v1",
    ]);
    await controller.showUrl(new URLSearchParams("type=versus&clan1=1"));
    expect(legacyCalls.at(-1)).toBe(
      "error: Invalid parameters: clan2 or team2 (missing)",
    );
    expect(requests).toEqual([]);
  });

  it("shows failures in the error dialog and keeps the shown versus", async () => {
    const controller = versusController();
    const params = {
      clan1: [1],
      team1: [],
      clan2: [2],
      team2: [],
      matchType: [],
    };
    await controller.open(params);
    legacyCalls = [];

    await controller.open({ ...params, clan2: [500] });

    expect(legacyCalls).toHaveLength(2);
    expect(legacyCalls[0]).toBe("BEGIN");
    expect(legacyCalls[1]).toMatch(/^error: /);
    expect(controller.getState().shown?.params).toEqual(params);
  });

  it("reloads the shown versus with a new match type", async () => {
    const controller = versusController();
    await controller.showUrl(
      new URLSearchParams("type=versus&clan1=1&clan2=2&matchType=_1V1"),
    );

    await controller.changeMatchType("all");

    expect(requests.at(-1)).toBe("common?clan1=1&clan2=2");
    expect(controller.getState().shown?.params.matchType).toEqual([]);
    expect(settings.get(VERSUS_MATCH_TYPE)).toBe("all");
  });

  it("appends the matches after the last one until a batch isn't full", async () => {
    const controller = versusController();
    await controller.showUrl(
      new URLSearchParams("type=versus&clan1=1&clan2=2"),
    );
    legacyCalls = [];

    await controller.loadMoreMatches();

    expect(requests.at(-1)).toBe(
      "matches?clan1=1&clan2=2&dateCursor=2020-01-02T00%3A00%3A00Z" +
        "&typeCursor=_1V1&mapCursor=1&regionCursor=EU&discriminatorCursor=d",
    );
    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS"]);
    expect(controller.getState().shown).toMatchObject({
      matches: [...FIRST_PAGE, ...NEXT_PAGE],
      more: false,
    });
  });
});
