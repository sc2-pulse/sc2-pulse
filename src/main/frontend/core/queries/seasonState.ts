import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderSeasonState = components["schemas"]["LadderSeasonState"];
export type SeasonStatePeriod = "DAY" | "WEEK" | "MONTH";

/** The first element of the season states' query keys. */
export const SEASON_STATE_RESOURCE = "season-state";

/**
 * Season states of every region for the period ending at `to` (exclusive,
 * epoch milliseconds): the online tab's player and game counts.
 */
export function seasonStateQuery(
  client: ApiClient,
  to: number,
  period: SeasonStatePeriod,
): QueryDefinition<readonly LadderSeasonState[]> {
  return {
    queryKey: [SEASON_STATE_RESOURCE, to, period],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/season/state/{to}/{period}", {
          params: { path: { to: String(to), period } },
        }),
      )) ?? [],
  };
}
