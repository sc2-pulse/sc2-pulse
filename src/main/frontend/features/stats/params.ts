// The ladder form's filter, which also selects the stats (legacy
// `Util.getFormParameters()` of `form-ladder`).

import { enumOfFullName } from "../../core/domain/enumUtil";
import {
  LEAGUE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../core/domain/enums";
import type { LadderFilter } from "../../core/queries/stats";

/** The filter of the ladder form's URL parameters, null if invalid. */
export function parseLadderFilter(
  params: URLSearchParams,
): LadderFilter | null {
  const season = Number(params.get("season"));
  if (!Number.isSafeInteger(season)) return null;
  try {
    return {
      season,
      queue: enumOfFullName(params.get("queue") ?? "", TEAM_FORMAT).fullName,
      teamType: enumOfFullName(params.get("teamType") ?? "", TEAM_TYPE)
        .fullName,
      regions: params
        .getAll("region")
        .map((region) => enumOfFullName(region, REGION).fullName),
      leagues: params
        .getAll("league")
        .map((league) => enumOfFullName(league, LEAGUE).fullName),
    };
  } catch {
    return null;
  }
}
