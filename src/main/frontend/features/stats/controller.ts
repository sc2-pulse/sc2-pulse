import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { seasonsQuery } from "../../core/queries/seasons";
import {
  activityQuery,
  leagueStatsQuery,
  playerBaseQuery,
  tierThresholdsQuery,
  type LadderFilter,
} from "../../core/queries/stats";

export interface StatsShown {
  readonly filter: LadderFilter;
  /** Epoch milliseconds; season progress and names are as of then. */
  readonly shownAt: number;
}

/**
 * The shown ladder filter of the stats tabs. The ladder (`features/ladder`)
 * shows it with every filter, inside its own request, and writes the URL.
 */
export interface StatsController {
  /**
   * Loads the stats of a filter, then shows them. Stats that failed to load
   * are shown empty, like legacy; the first failure rejects after that. The
   * stats of an older filter that load after a newer one are dropped.
   */
  readonly showFilter: (filter: LadderFilter) => Promise<void>;
  readonly getShown: () => StatsShown | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createStatsController(
  queryClient: QueryClient,
  client: ApiClient,
  applicationVersion: string,
  now: () => number,
): StatsController {
  let shown: StatsShown | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();

  async function showFilter(filter: LadderFilter): Promise<void> {
    const current = ++loads;
    // staleTime 0: every request refetches, like legacy; seasons are
    // loaded once per page, like legacy.
    const results = await Promise.allSettled([
      queryClient.query({
        ...seasonsQuery(client, applicationVersion),
        staleTime: Infinity,
      }),
      queryClient.query(playerBaseQuery(client, filter.queue, filter.teamType)),
      queryClient.query(activityQuery(client, filter)),
      queryClient.query(leagueStatsQuery(client, filter)),
      queryClient.query(tierThresholdsQuery(client, filter)),
    ]);
    if (current === loads) {
      shown = { filter, shownAt: now() };
      for (const listener of listeners) listener();
    }
    const failure = results.find((result) => result.status === "rejected");
    if (failure !== undefined) throw failure.reason;
  }

  return {
    showFilter,
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
