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
  vi,
} from "vitest";
import { createApiClient } from "../../core/api/client";
import { LOADING_STATUS } from "../../core/domain/enums";
import { mmrHistorySettings } from "../../core/settings/keys";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { DAY_MILLIS } from "../../core/time/clock";
import { createMmrHistoryController } from "./controller";

const NOW = Date.parse("2020-06-01T00:00:00Z");
const UID = "201-0-2-1.1.1";
const KEYS = mmrHistorySettings("test-mmr");
const HISTORY = {
  staticData: { LEGACY_UID: UID },
  history: {
    TIMESTAMP: [1588291200, 1590969600],
    RATING: [100, 200],
    SEASON: [1, 2],
    REGION_RANK: [10, 5],
    REGION_TEAM_COUNT: [100, 100],
  },
};

const server = setupServer();
let requests: string[];
let failHistories: boolean;
let reported: string[];
let shown: string[];
let patchLoads: number;
let failPatches: boolean;
const PATCH = { patch: { build: 40000, version: "5.0.0", versus: true } };
const QUEUE = { legacyUids: [UID], teamNames: new Map([[UID, "Team 1"]]) };

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => {
  server.close();
});

beforeEach(() => {
  requests = [];
  failHistories = false;
  reported = [];
  shown = [];
  patchLoads = 0;
  failPatches = false;
  const record = (request: Request) => {
    const url = new URL(request.url);
    requests.push(url.pathname + url.search);
  };
  server.use(
    http.get("*/api/team-histories", ({ request }) => {
      record(request);
      return failHistories
        ? new HttpResponse(null, { status: 500 })
        : HttpResponse.json([HISTORY]);
    }),
    http.get("*/api/team-history-summaries", ({ request }) => {
      record(request);
      return HttpResponse.json([
        { staticData: { LEGACY_UID: UID }, summary: { RATING_MAX: 200 } },
      ]);
    }),
    http.get("*/api/teams", ({ request }) => {
      record(request);
      return HttpResponse.json([]);
    }),
  );
});

function setup() {
  const settings = new SettingsStore(new MemoryStorage());
  const controller = createMmrHistoryController({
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
    keys: KEYS,
    now: () => NOW,
    currentSeason: () => Promise.resolve(2),
    reportError: (error) => reported.push(error.message),
    loadPatches: () => {
      patchLoads++;
      return failPatches
        ? Promise.reject(new Error("patches failed"))
        : Promise.resolve([PATCH]);
    },
    showError: (error) => shown.push(error.message),
  });
  return { settings, controller };
}

/** Requests of a path, their query parameters sorted. */
function historyRequests(): string[] {
  return requests.filter((r) => r.startsWith("/api/team-histories?"));
}

describe("MMR history controller", () => {
  it("loads histories and summaries", async () => {
    const { controller } = setup();
    await controller.load(QUEUE);
    expect(requests).toEqual(
      expect.arrayContaining([
        `/api/team-histories?teamLegacyUid=${UID}&history=TIMESTAMP&history=RATING`,
        `/api/team-history-summaries?teamLegacyUid=${UID}` +
          "&summary=GAMES&summary=RATING_LAST&summary=RATING_AVG" +
          "&summary=RATING_MAX&summary=REGION_RANK_LAST" +
          "&summary=REGION_TEAM_COUNT_LAST",
        `/api/teams?teamLegacyUid=${UID}&seasonMin=2`,
      ]),
    );
    const state = controller.getState();
    expect(state.allStatus).toBe(LOADING_STATUS.COMPLETE);
    expect(state.history?.shown).toHaveLength(1);
    expect(state.summary).toEqual([
      { legacyUid: UID, values: { RATING_MAX: 200 } },
    ]);
  });

  it("resets to no teams, dropping a running load", async () => {
    const { settings, controller } = setup();
    const initial = controller.getState();
    await controller.load(QUEUE);
    const running = controller.load(QUEUE);

    controller.reset();
    await running;

    expect(controller.getState()).toEqual(initial);
    const count = requests.length;
    settings.set(KEYS.endOfSeason, true);
    expect(requests).toHaveLength(count);
  });

  it("marks failed histories, keeps the summary", async () => {
    failHistories = true;
    const { controller } = setup();
    await controller.load(QUEUE);
    const state = controller.getState();
    expect(state.historyStatus).toBe(LOADING_STATUS.ERROR);
    expect(state.summaryStatus).toBe(LOADING_STATUS.COMPLETE);
    expect(state.allStatus).toBe(LOADING_STATUS.ERROR);
  });

  it("reloads histories for missing columns, refilters otherwise", async () => {
    const { settings, controller } = setup();
    await controller.load(QUEUE);
    settings.set(KEYS.endOfSeason, true);
    await vi.waitFor(() => {
      expect(controller.getState().history?.columns.size).toBe(3);
    });
    expect(historyRequests().at(-1)).toContain("history=SEASON");

    const count = historyRequests().length;
    settings.set(KEYS.endOfSeason, false);
    expect(historyRequests()).toHaveLength(count);
    expect(controller.getState().parameters?.endOfSeason).toBe(false);
  });

  it("reloads the range of a valid depth after the input timeout", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { settings, controller } = setup();
    await controller.load(QUEUE);
    const count = historyRequests().length;
    settings.set(KEYS.depth, "0");
    await vi.advanceTimersByTimeAsync(1000);
    expect(historyRequests()).toHaveLength(count);

    settings.set(KEYS.depth, "3");
    await vi.advanceTimersByTimeAsync(999);
    expect(historyRequests()).toHaveLength(count);
    await vi.advanceTimersByTimeAsync(1);
    await vi.waitFor(() => {
      expect(historyRequests()).toHaveLength(count + 1);
    });
    const from = new Date(NOW - 3 * DAY_MILLIS).toISOString();
    expect(
      new URLSearchParams(historyRequests().at(-1)?.split("?")[1]).get("from"),
    ).toBe(from);
  });

  it("completes a hovered point once per year", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { controller } = setup();
    await controller.load(QUEUE);
    const history = controller.getState().history?.shown[0];
    if (history === undefined) throw new Error("No history");
    const count = historyRequests().length;
    controller.hoverPoint({ history, index: 0 });
    await vi.advanceTimersByTimeAsync(100);
    await vi.waitFor(() => {
      expect(controller.getState().complete.get(UID)?.size).toBe(2);
    });
    expect(historyRequests()).toHaveLength(count + 1);
    expect(historyRequests().at(-1)).toContain("history=GLOBAL_TEAM_COUNT");

    controller.hoverPoint({ history, index: 1 });
    await vi.advanceTimersByTimeAsync(100);
    expect(historyRequests()).toHaveLength(count + 1);
  });
});

describe("MMR history controller with unnamed teams", () => {
  it("fails and reports histories and summaries of teams without names", async () => {
    const { controller } = setup();
    await controller.load({ legacyUids: [UID], teamNames: new Map() });
    const state = controller.getState();
    expect(state.historyStatus).toBe(LOADING_STATUS.ERROR);
    expect(state.summaryStatus).toBe(LOADING_STATUS.ERROR);
    expect(state.allStatus).toBe(LOADING_STATUS.ERROR);
    expect(state.history).toBeNull();
    expect(state.summary).toBeNull();
    expect(reported).toEqual([
      `No team for teamLegacyUid: ${UID}`,
      `No team for teamLegacyUid: ${UID}`,
    ]);
  });
});

describe("MMR history patches", () => {
  it("loads patches once while the setting is on", async () => {
    const { settings, controller } = setup();
    await controller.load(QUEUE);
    expect(patchLoads).toBe(0);
    settings.set(KEYS.patches, true);
    await vi.waitFor(() => {
      expect(controller.getState().patches).toEqual([PATCH]);
    });
    await controller.load(QUEUE);
    expect(patchLoads).toBe(1);
  });

  it("shows failures in the error dialog and retries on the next load", async () => {
    failPatches = true;
    const { settings, controller } = setup();
    settings.set(KEYS.patches, true);
    await controller.load(QUEUE);
    await vi.waitFor(() => {
      expect(shown).toEqual(["patches failed"]);
    });
    expect(controller.getState().patches).toBeNull();

    failPatches = false;
    await controller.load(QUEUE);
    await vi.waitFor(() => {
      expect(controller.getState().patches).toEqual([PATCH]);
    });
    expect(patchLoads).toBe(2);
  });
});
