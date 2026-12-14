import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { SERVER_CONSTANTS } from "../config/serverConstants";
import { batched } from "./batches";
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

/** The last team of each legacy uid. */
export function lastTeamsQuery(
  client: ApiClient,
  legacyUids: readonly string[],
): QueryDefinition<readonly LadderTeam[]> {
  return {
    queryKey: ["last-teams", legacyUids],
    queryFn: () =>
      batched(legacyUids, SERVER_CONSTANTS.lastTeamLegacyUidCountMax, (batch) =>
        unwrap(
          client.GET("/api/teams?last", {
            params: { query: { last: true, teamLegacyUid: batch } },
          }),
        ),
      ),
  };
}

/** Teams of the legacy uids since a season. */
export function legacyUidTeamsQuery(
  client: ApiClient,
  legacyUids: readonly string[],
  seasonMin: number,
): QueryDefinition<readonly LadderTeam[]> {
  return {
    queryKey: ["legacy-uid-teams", legacyUids, seasonMin],
    queryFn: () =>
      batched(legacyUids, SERVER_CONSTANTS.teamLegacyUidCountMax, (batch) =>
        unwrap(
          client.GET("/api/teams", {
            params: { query: { teamLegacyUid: batch, seasonMin } },
          }),
        ),
      ),
  };
}
