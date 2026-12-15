import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse, type JsonBodyType } from "msw";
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
import { activityQuery } from "../../core/queries/stats";
import { createStatsController } from "./controller";
import { parseLadderFilter } from "../ladder";

const FORM_PARAMS =
  "season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU" +
  "&league=GOLD&league=MASTER";
const SHOWN_AT = 1578009600000;

const server = setupServer();
let legacyCalls: string[];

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
  Reflect.set(globalThis, "STATUS", { BEGIN: "BEGIN", SUCCESS: "SUCCESS" });
  Reflect.set(globalThis, "Session", {
    isHistorical: false,
    setGeneratingStatus: (status: string) => legacyCalls.push(status),
    onPersonalException: (error: Error) =>
      legacyCalls.push(`error: ${error.message}`),
    updateApplicationVersion: () => legacyCalls.push("version"),
  });
  Reflect.set(globalThis, "HistoryUtil", {
    pushState: () => legacyCalls.push("push"),
    updateActiveTabs: () => legacyCalls.push("tabs"),
  });
});

function setup() {
  const client = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => fetch(request),
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    queryClient,
    stats: createStatsController(queryClient, client, "1", () => SHOWN_AT),
  };
}

function filter() {
  return parseLadderFilter(new URLSearchParams(FORM_PARAMS));
}

describe("stats controller", () => {
  it("loads every stats request of the filter, then shows it", async () => {
    const requested: string[] = [];
    const record =
      (response: JsonBodyType) =>
      ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        requested.push(url.pathname + url.search);
        return HttpResponse.json(response);
      };
    server.use(
      http.get("*/api/seasons", record([])),
      http.get("*/api/stats/player-base", record([])),
      http.get("*/api/stats/activity", record({})),
      http.get("*/api/ladder/stats/league/*", record([])),
      http.get("*/api/tier-thresholds", record({})),
    );
    const { stats } = setup();
    let notified = 0;
    stats.subscribe(() => {
      notified++;
    });

    await stats.showParams(new URLSearchParams(FORM_PARAMS));

    expect(requested.toSorted()).toEqual([
      "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU/GOLD,MASTER",
      "/api/seasons?v=1",
      "/api/stats/activity?queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
      "/api/stats/player-base?queue=LOTV_1V1&teamType=ARRANGED",
      "/api/tier-thresholds?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
    ]);
    expect(stats.getShown()).toEqual({ filter: filter(), shownAt: SHOWN_AT });
    expect(notified).toBe(1);
    // The ladder request writes the history entry.
    expect(legacyCalls).toEqual(["BEGIN", "SUCCESS"]);
  });

  it("shows the stats that loaded and reports the failure", async () => {
    server.use(
      http.get("*/api/seasons", () => HttpResponse.json([])),
      http.get("*/api/stats/player-base", () => HttpResponse.json([])),
      http.get("*/api/stats/activity", () =>
        HttpResponse.json({ "1": { regionTeamCount: { US: 1 } } }),
      ),
      http.get("*/api/ladder/stats/league/*", () =>
        HttpResponse.json(null, { status: 500 }),
      ),
      http.get("*/api/tier-thresholds", () => HttpResponse.json({})),
    );
    const { stats, queryClient, client } = setup();

    await stats.showParams(new URLSearchParams(FORM_PARAMS));

    expect(stats.getShown()?.filter).toEqual(filter());
    expect(
      queryClient.getQueryData(activityQuery(client, filter()).queryKey),
    ).toEqual({ "1": { regionTeamCount: { US: 1 } } });
    expect(legacyCalls).toHaveLength(2);
    expect(legacyCalls[0]).toBe("BEGIN");
    expect(legacyCalls[1]).toMatch(/^error: /);
  });

  it("reports invalid form parameters like failed requests, without a request", async () => {
    const { stats } = setup();

    await stats.showParams(
      new URLSearchParams("season=1&queue=LOTV_5V5&teamType=ARRANGED"),
    );

    expect(stats.getShown()).toBeNull();
    expect(legacyCalls).toEqual([
      "BEGIN",
      "error: Invalid parameters: queue=LOTV_5V5",
    ]);
  });
});
