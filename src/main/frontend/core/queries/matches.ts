import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import { groupQuery, type GroupIds } from "../domain/group";
import type { QueryDefinition } from "./query";

export type LadderMatch = components["schemas"]["LadderMatch"];
export type LadderMatchParticipant =
  components["schemas"]["LadderMatchParticipant"];
export type LadderTeamState = components["schemas"]["LadderTeamState"];
export type MatchPage =
  components["schemas"]["CursorNavigableResultListLadderMatch"];
/** Filters and cursor of the VOD search. */
export type VodMatchesQuery = Omit<
  paths["/api/matches?vod"]["get"]["parameters"]["query"],
  "vod"
>;
export type SC2Map = components["schemas"]["SC2Map"];

const EMPTY_PAGE: MatchPage = { navigation: {}, result: [] };

/** A page of matches with Twitch VODs, newest first. */
export function vodMatchesQuery(
  client: ApiClient,
  query: VodMatchesQuery,
): QueryDefinition<MatchPage> {
  return {
    queryKey: ["vod-matches", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/matches?vod", {
          params: { query: { ...query, vod: true } },
        }),
      )) ?? EMPTY_PAGE,
  };
}

/** Maps of the current season's 1v1 ladder (`season`: its pulse id). */
export function current1v1MapsQuery(
  client: ApiClient,
  season: number,
): QueryDefinition<readonly SC2Map[]> {
  return {
    queryKey: ["maps", season, "_1V1"],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/maps", {
          params: { query: { season, teamFormat: "_1V1" } },
        }),
      )) ?? [],
  };
}

/** A match type filter of the API, e.g. "_1V1". */
export type MatchType = NonNullable<
  NonNullable<
    paths["/api/character-matches"]["get"]["parameters"]["query"]
  >["type"]
>[number];

/**
 * A page of the matches of a group's characters (the character view: a group
 * of one character), newest first; `after` continues a page.
 */
export function groupMatchesQuery(
  client: ApiClient,
  ids: GroupIds,
  type: MatchType | null,
  after: string | null,
): QueryDefinition<MatchPage> {
  const query = {
    ...groupQuery(ids),
    ...(type === null ? {} : { type: [type] }),
    ...(after === null ? {} : { after }),
  };
  return {
    queryKey: ["character-matches", query],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/character-matches", { params: { query } }),
      )) ?? EMPTY_PAGE,
  };
}
