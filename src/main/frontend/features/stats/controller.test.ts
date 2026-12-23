import { QueryClient } from "@tanstack/react-query";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import { activityQuery } from "../../core/queries/stats";
import { createGate } from "../../core/services/testing/fakes";
import { createStatsController } from "./controller";
import { parseLadderFilter } from "../ladder";

const FORM_PARAMS =
  "season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU" +
  "&league=GOLD&league=MASTER";
const SHOWN_AT = 1578009600000;

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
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

    await stats.showFilter(filter());

    expect(requested.toSorted()).toEqual([
      "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU/GOLD,MASTER",
      "/api/seasons?v=1",
      "/api/stats/activity?queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
      "/api/stats/player-base?queue=LOTV_1V1&teamType=ARRANGED",
      "/api/tier-thresholds?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
    ]);
    expect(stats.getState().shown).toEqual({
      filter: filter(),
      shownAt: SHOWN_AT,
    });
    expect(notified).toBe(1);
  });

  it("shows the stats that loaded, then rejects with the failure", async () => {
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

    await expect(stats.showFilter(filter())).rejects.toThrow();

    expect(stats.getState().shown?.filter).toEqual(filter());
    expect(
      queryClient.getQueryData(activityQuery(client, filter()).queryKey),
    ).toEqual({ "1": { regionTeamCount: { US: 1 } } });
  });

  it("drops the stats of an older filter that load last", async () => {
    const gate = createGate();
    server.use(
      http.get("*/api/seasons", () => HttpResponse.json([])),
      http.get("*/api/stats/player-base", () => HttpResponse.json([])),
      http.get("*/api/stats/activity", () => HttpResponse.json({})),
      http.get("*/api/ladder/stats/league/*", () => HttpResponse.json([])),
      http.get("*/api/tier-thresholds", async ({ request }) => {
        if (new URL(request.url).searchParams.get("season") === "1")
          await gate.opened;
        return HttpResponse.json({});
      }),
    );
    const { stats } = setup();

    const older = stats.showFilter(filter());
    await stats.showFilter({ ...filter(), season: 2 });
    gate.open();
    await older;

    expect(stats.getState().shown?.filter.season).toBe(2);
  });
});
