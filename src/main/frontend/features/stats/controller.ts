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
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { parseLadderFilter } from "./params";

export interface StatsShown {
  readonly filter: LadderFilter;
  /** Epoch milliseconds; season progress and names are as of then. */
  readonly shownAt: number;
}

/**
 * The shown ladder filter of the stats tabs. Legacy's ladder form shows it
 * (`SC2PulseReact.showStats`) and writes the URL until the ladder migrates.
 */
export interface StatsController {
  /**
   * Loads the stats of the ladder form's parameters (its submit and
   * `?type=ladder` links, the same parameters), then shows them; the overlay
   * and errors, invalid parameters included, are legacy's. Stats that failed
   * to load are shown empty, like legacy.
   */
  readonly showParams: (params: URLSearchParams) => Promise<void>;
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
  const listeners = new Set<() => void>();

  // Invalid params throw inside the request: legacy shows the error.
  function showParams(params: URLSearchParams): Promise<void> {
    return runLegacyRequest(async () => {
      const filter = parseLadderFilter(params);
      // staleTime 0: every request refetches, like legacy; seasons are
      // loaded once per page, like legacy.
      const results = await Promise.allSettled([
        queryClient.query({
          ...seasonsQuery(client, applicationVersion),
          staleTime: Infinity,
        }),
        queryClient.query(
          playerBaseQuery(client, filter.queue, filter.teamType),
        ),
        queryClient.query(activityQuery(client, filter)),
        queryClient.query(leagueStatsQuery(client, filter)),
        queryClient.query(tierThresholdsQuery(client, filter)),
      ]);
      shown = { filter, shownAt: now() };
      for (const listener of listeners) listener();
      const failure = results.find((result) => result.status === "rejected");
      if (failure !== undefined) throw failure.reason;
    });
  }

  return {
    showParams,
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
