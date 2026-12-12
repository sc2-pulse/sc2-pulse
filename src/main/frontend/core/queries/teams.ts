import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

export type LadderTeam = components["schemas"]["LadderTeam"];
/** Filters of the recently active teams search. */
export type RecentTeamsQuery = Omit<
  paths["/api/teams?recent"]["get"]["parameters"]["query"],
  "recent"
>;

/** Recently active teams by league, race, MMR and wins: the team search. */
export function recentTeamsQuery(
  client: ApiClient,
  query: RecentTeamsQuery,
): QueryDefinition<readonly LadderTeam[]> {
  return {
    queryKey: ["team-search", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/teams?recent", {
          params: { query: { ...query, recent: true } },
        }),
      )) ?? [],
  };
}
