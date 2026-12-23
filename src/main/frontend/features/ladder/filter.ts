// The ladder form's filter, which also selects the stats (legacy
// `Util.getFormParameters()` of `form-ladder`).

import { z } from "zod";
import {
  LEAGUE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../core/domain/enums";
import {
  fullNameParam,
  int32Param,
  parseUrlParams,
} from "../../core/domain/urlParams";
import type { LadderFilter } from "../../core/queries/stats";

export const LADDER_FILTER_SHAPE = {
  season: int32Param,
  queue: fullNameParam(TEAM_FORMAT),
  teamType: fullNameParam(TEAM_TYPE),
  region: z.array(fullNameParam(REGION)),
  league: z.array(fullNameParam(LEAGUE)),
};

export const LADDER_FILTER_ARRAYS = ["region", "league"] as const;

/** Every filter parameter name. */
export const LADDER_FILTER_PARAMS = Object.keys(LADDER_FILTER_SHAPE);

// In enum order: the league stats path lists them in this order.
const ALL_REGIONS = Object.values(REGION).map((region) => region.fullName);
const ALL_LEAGUES = Object.values(LEAGUE).map((league) => league.fullName);

type ParsedLadderFilter = z.output<z.ZodObject<typeof LADDER_FILTER_SHAPE>>;

/**
 * The filter of parsed parameters. Missing regions or leagues select all of
 * them: the APIs' meaning of none, and the URL leaves them out when all are
 * selected.
 */
export function ladderFilterOf({
  region,
  league,
  ...filter
}: ParsedLadderFilter): LadderFilter {
  return {
    ...filter,
    regions: region.length === 0 ? ALL_REGIONS : region,
    leagues: league.length === 0 ? ALL_LEAGUES : league,
  };
}

/** The form's defaults of a season: 1v1, all regions and leagues. */
export function defaultLadderFilter(season: number): LadderFilter {
  return {
    season,
    queue: TEAM_FORMAT._1V1.fullName,
    teamType: TEAM_TYPE.ARRANGED.fullName,
    regions: ALL_REGIONS,
    leagues: ALL_LEAGUES,
  };
}

/**
 * The selected values in canonical form: enum order without duplicates, none
 * if all are selected.
 */
function canonicalSelection(
  selected: readonly string[],
  all: readonly string[],
): readonly string[] {
  const set = new Set(selected);
  return all.every((value) => set.has(value))
    ? []
    : all.filter((value) => set.has(value));
}

/**
 * The filter of the ladder form's URL parameters.
 *
 * @throws InvalidUrlParamsError
 */
export function parseLadderFilter(params: URLSearchParams): LadderFilter {
  return ladderFilterOf(
    parseUrlParams(z.object(LADDER_FILTER_SHAPE), params, {
      arrays: LADDER_FILTER_ARRAYS,
    }),
  );
}

/**
 * The form's parameters, in its order (legacy form data); regions and leagues
 * in enum order without duplicates, left out if all are selected.
 */
export function ladderFilterUrlParams(filter: LadderFilter): URLSearchParams {
  const params = new URLSearchParams({
    season: String(filter.season),
    queue: filter.queue,
    teamType: filter.teamType,
  });
  for (const region of canonicalSelection(filter.regions, ALL_REGIONS))
    params.append("region", region);
  for (const league of canonicalSelection(filter.leagues, ALL_LEAGUES))
    params.append("league", league);
  return params;
}

/** Whether the URL has any filter parameter: it isn't the bare route. */
export function hasLadderFilter(search: URLSearchParams): boolean {
  return LADDER_FILTER_PARAMS.some((name) => search.has(name));
}

/**
 * The filter of a filter route's URL; null without filter parameters (the bare
 * stats tab).
 *
 * @throws InvalidUrlParamsError
 */
export function ladderFilterOfUrl(
  search: URLSearchParams,
): LadderFilter | null {
  return hasLadderFilter(search) ? parseLadderFilter(search) : null;
}

/**
 * A filter route's URL in canonical form; empty for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalLadderFilterSearch(
  search: URLSearchParams,
): URLSearchParams {
  const filter = ladderFilterOfUrl(search);
  return filter === null
    ? new URLSearchParams()
    : ladderFilterUrlParams(filter);
}
