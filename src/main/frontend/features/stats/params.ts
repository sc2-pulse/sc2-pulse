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
  integerParam,
  parseUrlParams,
} from "../../core/domain/urlParams";
import type { LadderFilter } from "../../core/queries/stats";

/** Missing regions or leagues select none, like the unchecked form. */
const LADDER_FILTER_SCHEMA = z.object({
  season: integerParam,
  queue: fullNameParam(TEAM_FORMAT),
  teamType: fullNameParam(TEAM_TYPE),
  region: z.array(fullNameParam(REGION)),
  league: z.array(fullNameParam(LEAGUE)),
});

/**
 * The filter of the ladder form's URL parameters.
 *
 * @throws InvalidUrlParamsError
 */
export function parseLadderFilter(params: URLSearchParams): LadderFilter {
  const { region, league, ...filter } = parseUrlParams(
    LADDER_FILTER_SCHEMA,
    params,
    { arrays: ["region", "league"] },
  );
  return { ...filter, regions: region, leagues: league };
}
