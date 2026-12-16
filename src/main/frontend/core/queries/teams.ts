import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { SERVER_CONSTANTS } from "../config/serverConstants";
import { groupQuery, type GroupIds } from "../domain/group";
import { batched } from "./batches";
import type { QueryDefinition } from "./query";

export type LadderTeam = components["schemas"]["LadderTeam"];
export type LadderPage =
  components["schemas"]["CursorNavigableResultListLadderTeam"];
/** Filter, sort and cursor of a ladder page. */
export type LadderQuery = NonNullable<
  paths["/api/teams?queue&season"]["get"]["parameters"]["query"]
>;
/** Filter of the following ladder (the ladder form's). */
export type FollowingLadderQuery = NonNullable<
  paths["/api/my/following/ladder"]["get"]["parameters"]["query"]
>;

/** A queue's API name, e.g. "LOTV_1V1". */
export type QueueTypeName = NonNullable<
  NonNullable<
    paths["/api/character-teams"]["get"]["parameters"]["query"]
  >["queue"]
>[number];

const EMPTY_LADDER_PAGE: LadderPage = { navigation: {}, result: [] };

/** A ladder page by MMR (cursor navigation). */
export function ladderQuery(
  client: ApiClient,
  query: LadderQuery,
): QueryDefinition<LadderPage> {
  return {
    queryKey: ["ladder", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/teams?queue&season", { params: { query } }),
      )) ?? EMPTY_LADDER_PAGE,
  };
}

/** Teams of the signed-in account's followed players (the personal ladder). */
export function followingLadderQuery(
  client: ApiClient,
  query: FollowingLadderQuery,
): QueryDefinition<readonly LadderTeam[]> {
  return {
    queryKey: ["following-ladder", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/my/following/ladder", { params: { query } }),
      )) ?? [],
  };
}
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

/**
 * Teams of a group's characters of a queue in a season (the group view's
 * "Teams" tab); the server requires one queue and one season for groups of
 * more than one character.
 */
export function groupTeamsQuery(
  client: ApiClient,
  ids: GroupIds,
  queue: QueueTypeName,
  season: number,
): QueryDefinition<readonly LadderTeam[]> {
  const query = { ...groupQuery(ids), queue: [queue], season: [season] };
  return {
    queryKey: ["group-teams", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/character-teams", { params: { query } }),
      )) ?? [],
  };
}

/** Teams of a character in a season (the character view's "Teams" tab). */
export function characterTeamsQuery(
  client: ApiClient,
  characterId: number,
  season: number,
): QueryDefinition<readonly LadderTeam[]> {
  return {
    queryKey: ["character-teams", characterId, season],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/character-teams", {
          params: { query: { characterId: [characterId], season: [season] } },
        }),
      )) ?? [],
  };
}
