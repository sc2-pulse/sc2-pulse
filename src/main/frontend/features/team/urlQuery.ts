import type { ApiClient } from "../../core/api/client";
import type { QueryDefinition } from "../../core/queries/query";
import { recentTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import {
  recentTeamsRequest,
  teamSearchOfUrl,
  teamSearchUrlParams,
  type TeamSearchParams,
} from "./model";

export const TEAM_SEARCH_PATH = "/search/teams";
/** The first element of the team search's query keys. */
export const TEAM_SEARCH_RESOURCE = "team-search";

export interface TeamSearchResult {
  /** In server order; the tab sorts them. */
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The search of the route's URL; null for the bare route, which opens the
 * default search's URL.
 *
 * @throws InvalidUrlParamsError
 */
export function teamSearchUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<TeamSearchResult> | null {
  const params = teamSearchOfUrl(search);
  return params === null ? null : teamSearchQuery(client, params);
}

export function teamSearchQuery(
  client: ApiClient,
  params: TeamSearchParams,
): QueryDefinition<TeamSearchResult> {
  const { queryFn } = recentTeamsQuery(client, recentTeamsRequest(params));
  return {
    queryKey: [TEAM_SEARCH_RESOURCE, teamSearchUrlParams(params).toString()],
    queryFn: async () => ({
      teams: await queryFn(),
      loadedAt: SYSTEM_CLOCK.now(),
    }),
  };
}
