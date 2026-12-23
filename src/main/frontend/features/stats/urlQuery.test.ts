import { describe, expect, it } from "vitest";
import { createApiClient } from "../../core/api/client";
import type { LadderFilter } from "../../core/queries/stats";
import { ladderStatsQuery } from "./urlQuery";

const FILTER: LadderFilter = {
  season: 1,
  queue: "LOTV_1V1",
  teamType: "ARRANGED",
  regions: ["US", "EU"],
  leagues: ["GOLD", "MASTER"],
};
const ACTIVITY = { "1": { regionTeamCount: { US: 1 } } };
const LEAGUE_STATS =
  "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU/GOLD,MASTER";

/** Loads the filter's stats; `failing` paths fail. */
async function load(failing: readonly string[] = []) {
  const requests: string[] = [];
  const client = createApiClient({
    contextPath: "https://localhost",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: (request) => {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      requests.push(path + url.search);
      return Promise.resolve(
        failing.includes(path)
          ? new Response(null, { status: 500 })
          : Response.json(path === "/api/stats/activity" ? ACTIVITY : []),
      );
    },
  });
  return { requests, stats: await ladderStatsQuery(client, FILTER).queryFn() };
}

describe("ladderStatsQuery", () => {
  it("loads every stats request of the filter", async () => {
    const { requests, stats } = await load();

    expect(requests.toSorted()).toEqual([
      LEAGUE_STATS,
      "/api/stats/activity?queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
      "/api/stats/player-base?queue=LOTV_1V1&teamType=ARRANGED",
      "/api/tier-thresholds?season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU&league=GOLD&league=MASTER",
    ]);
    expect(stats).toMatchObject({ filter: FILTER, activity: ACTIVITY });
    expect(stats.failure).toBeUndefined();
  });

  it("has the stats that loaded and the failure of the others", async () => {
    const { stats } = await load([LEAGUE_STATS]);

    expect(stats).toMatchObject({ activity: ACTIVITY, playerBase: [] });
    expect(stats.leagueStats).toBeUndefined();
    expect(stats.failure).toBeInstanceOf(Error);
  });
});
