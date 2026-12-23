import type { ApiClient } from "../../core/api/client";
import type { QueryDefinition } from "../../core/queries/query";
import {
  activityQuery,
  leagueStatsQuery,
  playerBaseQuery,
  tierThresholdsQuery,
  type LadderFilter,
  type LadderLeagueStats,
  type LadderStatsResult,
  type QueueStats,
  type TierThresholds,
} from "../../core/queries/stats";
import { SYSTEM_CLOCK } from "../../core/time/clock";

/** The first element of the stats tabs' query keys. */
export const LADDER_STATS_RESOURCE = "ladder-stats";

/** The stats of a ladder filter; undefined ones failed to load. */
export interface LadderStats {
  readonly filter: LadderFilter;
  /** Epoch milliseconds; season progress and names are as of then. */
  readonly loadedAt: number;
  readonly playerBase: readonly QueueStats[] | undefined;
  readonly activity: Readonly<Record<string, LadderStatsResult>> | undefined;
  readonly leagueStats: readonly LadderLeagueStats[] | undefined;
  readonly tierThresholds: TierThresholds | undefined;
  /** The first request's failure; undefined if all loaded. */
  readonly failure: Error | undefined;
}

/**
 * The stats of the filter's tabs, shown at once. A failed request doesn't
 * reject: the stats that loaded are shown, like legacy.
 */
export function ladderStatsQuery(
  client: ApiClient,
  filter: LadderFilter,
): QueryDefinition<LadderStats> {
  return {
    queryKey: [LADDER_STATS_RESOURCE, filter],
    queryFn: async () => {
      const results = await Promise.allSettled([
        playerBaseQuery(client, filter.queue, filter.teamType).queryFn(),
        activityQuery(client, filter).queryFn(),
        leagueStatsQuery(client, filter).queryFn(),
        tierThresholdsQuery(client, filter).queryFn(),
      ]);
      const [playerBase, activity, leagueStats, tierThresholds] = results;
      return {
        filter,
        loadedAt: SYSTEM_CLOCK.now(),
        playerBase: valueOf(playerBase),
        activity: valueOf(activity),
        leagueStats: valueOf(leagueStats),
        tierThresholds: valueOf(tierThresholds),
        failure: failureOf(results),
      };
    },
  };
}

function failureOf(
  results: readonly PromiseSettledResult<unknown>[],
): Error | undefined {
  const failed = results.find((result) => result.status === "rejected");
  if (failed === undefined) return undefined;
  const reason: unknown = failed.reason;
  return reason instanceof Error ? reason : new Error(String(reason));
}

function valueOf<T>(result: PromiseSettledResult<T>): T | undefined {
  return result.status === "fulfilled" ? result.value : undefined;
}
