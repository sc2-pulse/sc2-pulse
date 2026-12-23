import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { seasonsQuery } from "../../core/queries/seasons";
import {
  activityQuery,
  leagueStatsQuery,
  playerBaseQuery,
  tierThresholdsQuery,
  type LadderFilter,
} from "../../core/queries/stats";
import type { ReadonlyStore } from "../../core/services/store";

export interface StatsShown {
  readonly filter: LadderFilter;
  /** Epoch milliseconds; season progress and names are as of then. */
  readonly shownAt: number;
}

export interface StatsState {
  readonly shown: StatsShown | null;
}

/**
 * The shown ladder filter of the stats tabs. The ladder (`features/ladder`)
 * shows it with every filter, inside its own request, and writes the URL.
 */
export interface StatsController extends ReadonlyStore<StatsState> {
  /**
   * Loads the stats of a filter, then shows them. Stats that failed to load
   * are shown empty, like legacy; the first failure rejects after that. The
   * stats of an older filter that load after a newer one are dropped.
   */
  readonly showFilter: (filter: LadderFilter) => Promise<void>;
}

export function createStatsController(
  queryClient: QueryClient,
  client: ApiClient,
  applicationVersion: string,
  now: () => number,
): StatsController {
  const store = createStore<StatsState>(() => ({ shown: null }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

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
    if (current === loads)
      store.setState({ shown: { filter, shownAt: now() } });
    const failure = results.find((result) => result.status === "rejected");
    if (failure !== undefined) throw failure.reason;
  }

  return {
    showFilter,
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
