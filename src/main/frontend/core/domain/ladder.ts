// Ladder helpers ported from legacy Util.js.

import { LEAGUE, RACE, TEAM_FORMAT, TIER_RANGE } from "./enums";
import type { League, Race, TeamFormat, TeamType } from "./enums";
import { enumOfNamePrefix } from "./enumUtil";

/** Top teams of a region ladder that are in Grandmaster league. */
export const GRANDMASTER_TEAM_COUNT = 200;

export interface LeagueRange {
  readonly league: League;
  readonly tierType: number;
}

/**
 * Estimated league and tier of a rank, by the top percentage of teams.
 * Undefined if the rank is outside of the team count.
 */
export function getLeagueRange(
  rank: number,
  teamCount: number,
): LeagueRange | undefined {
  if (rank <= GRANDMASTER_TEAM_COUNT)
    return { league: LEAGUE.GRANDMASTER, tierType: 0 };

  const topPercentage = (rank / teamCount) * 100;
  return Object.values(TIER_RANGE).find(
    (range) => topPercentage <= range.bottomThreshold,
  );
}

/** "TvZ" -> [TERRAN, ZERG]. */
export function parseMatchUp(matchUp: string): [Race, Race] {
  const [race1, race2] = matchUp.split("v");
  if (race1 === undefined || race2 === undefined)
    throw new Error("Invalid match-up: " + matchUp);
  return [enumOfNamePrefix(race1, RACE), enumOfNamePrefix(race2, RACE)];
}

/** Orders match-ups by race order: TvT, TvP, ..., PvT, ... */
export function matchUpComparator(a: string, b: string): number {
  const [a1, a2] = parseMatchUp(a);
  const [b1, b2] = parseMatchUp(b);
  return a1.order - b1.order || a2.order - b2.order;
}

/** "1V1", "2V2 Team", "4V4 Solo", ... */
export function getTeamFormatAndTeamTypeString(
  teamFormat: TeamFormat,
  teamType: TeamType,
): string {
  return (
    teamFormat.name +
    (teamFormat === TEAM_FORMAT._1V1 ? "" : " " + teamType.secondaryName)
  );
}

/** 1-based rank of the `index`-th item of a page. */
export function calculateRank(
  meta: { readonly page: number; readonly perPage: number },
  index: number,
): number {
  return (meta.page - 1) * meta.perPage + index + 1;
}
