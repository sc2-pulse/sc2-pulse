// The routes' canonical URLs: one form per route, shared by the features' URL
// writers and the server's legacy redirects and canonical tags (Java
// `AppRoute`). A direct load with valid but non-canonical parameters replaces
// its URL with the canonical one.

import { SERVER_CONSTANTS } from "../core/config/serverConstants";
import {
  canonicalGroupSearch,
  GROUP_ID_PARAMETERS,
} from "../core/domain/group";
import {
  canonicalVersusSearch,
  VERSUS_URL_PARAMS,
} from "../core/domain/versus";
import {
  canonicalCharacterSearch,
  CHARACTER_SEARCH_URL_PARAMS,
} from "../features/character-search";
import { canonicalClanSearch, CLAN_SEARCH_URL_PARAMS } from "../features/clan";
import {
  canonicalLadderFilterSearch,
  canonicalLadderSearch,
  LADDER_FILTER_PARAMS,
  LADDER_URL_PARAMS,
} from "../features/ladder";
import { canonicalOnlineSearch, ONLINE_URL_PARAMS } from "../features/online";
import { canonicalTeamSearch, TEAM_SEARCH_URL_PARAMS } from "../features/team";
import {
  canonicalTeamMmrSearch,
  TEAM_MMR_URL_PARAMS,
} from "../features/team-mmr";
import { canonicalVodSearch, VOD_SEARCH_URL_PARAMS } from "../features/vod";

/** Routes with URL parameters: Java `AppRoute` ids. */
export type CanonicalRoute = keyof typeof SERVER_CONSTANTS.appRouteParameters;

interface CanonicalRouteRules {
  /** The route schema's parameter names. */
  readonly params: readonly string[];
  /**
   * The route's parameters in canonical form, other parameters left out.
   *
   * @throws Error for invalid parameters (InvalidUrlParamsError mostly)
   */
  readonly canonical: (search: URLSearchParams) => URLSearchParams;
}

export const CANONICAL_ROUTE_RULES: Readonly<
  Record<CanonicalRoute, CanonicalRouteRules>
> = {
  ladder: { params: LADDER_URL_PARAMS, canonical: canonicalLadderSearch },
  ladderFilter: {
    params: LADDER_FILTER_PARAMS,
    canonical: canonicalLadderFilterSearch,
  },
  players: {
    params: CHARACTER_SEARCH_URL_PARAMS,
    canonical: canonicalCharacterSearch,
  },
  clans: { params: CLAN_SEARCH_URL_PARAMS, canonical: canonicalClanSearch },
  teams: { params: TEAM_SEARCH_URL_PARAMS, canonical: canonicalTeamSearch },
  vods: { params: VOD_SEARCH_URL_PARAMS, canonical: canonicalVodSearch },
  online: { params: ONLINE_URL_PARAMS, canonical: canonicalOnlineSearch },
  versus: { params: VERSUS_URL_PARAMS, canonical: canonicalVersusSearch },
  group: { params: GROUP_ID_PARAMETERS, canonical: canonicalGroupSearch },
  teamHistory: {
    params: TEAM_MMR_URL_PARAMS,
    canonical: canonicalTeamMmrSearch,
  },
};

/** Whether the URL has none of the route's parameters: the bare route. */
export function isBareSearch(
  route: CanonicalRoute,
  search: URLSearchParams,
): boolean {
  const params: readonly string[] = SERVER_CONSTANTS.appRouteParameters[route];
  return !params.some((name) => search.has(name));
}

/**
 * The query the route shows for `search` (Java `AppRoute#normalize`): the
 * canonical parameters, then the others (ignored by the routes) in their
 * order. Unchanged if the parameters are invalid: the route reports them.
 */
export function normalizedSearch(
  route: CanonicalRoute,
  search: URLSearchParams,
): URLSearchParams {
  const params: readonly string[] = SERVER_CONSTANTS.appRouteParameters[route];
  let canonical: URLSearchParams;
  try {
    canonical = CANONICAL_ROUTE_RULES[route].canonical(search);
  } catch {
    return search;
  }
  for (const [name, value] of search)
    if (!params.includes(name)) canonical.append(name, value);
  return canonical;
}
