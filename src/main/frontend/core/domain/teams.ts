// Team helpers ported from legacy TeamUtil.js.

import { LEAGUE, REGION, TEAM_TYPE, TIER_RANGE } from "./enums";
import { enumOfId, enumOfName } from "./enumUtil";
import {
  getLeagueRange,
  GRANDMASTER_TEAM_COUNT,
  type LeagueRange,
} from "./ladder";

/** The team fields of a team legacy uid. */
export interface TeamLegacyUidSource {
  readonly queueType?: number | null;
  readonly teamType?: number | null;
  readonly region: string;
  readonly legacyId: string;
}

/** Legacy `TeamUtil.getTeamLegacyUid`. */
export function teamLegacyUid(team: TeamLegacyUidSource): string {
  return [
    team.queueType,
    enumOfId(team.teamType ?? 0, TEAM_TYPE).code,
    enumOfName(team.region, REGION).code,
    team.legacyId,
  ].join("-");
}

/** Legacy `TeamUtil.getTeamMmrHistoryHref` of one team. */
export function teamHistoryHref(
  contextPath: string,
  team: TeamLegacyUidSource,
): string {
  const params = new URLSearchParams([
    ["type", "team-mmr"],
    ["teamLegacyUid", teamLegacyUid(team)],
  ]);
  return `${contextPath}/team/history?${params.toString()}`;
}

/** Legacy `Util.isUndefinedRank`: ranks start at 1, 0 means none. */
export function isDefinedRank(rank: number | null | undefined): rank is number {
  return rank != null && rank !== 0;
}

/** Ranks of a team in its scopes. */
export interface TeamRanks {
  readonly globalRank?: number | null;
  readonly globalTeamCount?: number | null;
  readonly regionRank?: number | null;
  readonly regionTeamCount?: number | null;
}

/**
 * Legacy `TeamUtil.getGlobalLeagueRange`: the league the global rank would
 * have, the top teams of every region are Grandmasters. Undefined without a
 * rank.
 */
export function globalLeagueRange(team: TeamRanks): LeagueRange | undefined {
  const { globalRank, globalTeamCount } = team;
  if (!isDefinedRank(globalRank) || globalTeamCount == null) return undefined;
  if (globalRank <= Object.values(REGION).length * GRANDMASTER_TEAM_COUNT)
    return { league: LEAGUE.GRANDMASTER, tierType: 0 };

  const topPercentage = (globalRank / globalTeamCount) * 100;
  return Object.values(TIER_RANGE).find(
    (range) => topPercentage <= range.bottomThreshold,
  );
}

/**
 * Legacy `TeamUtil.getTeamRegionLeagueRange`: the league the region rank
 * would have. Undefined without a rank.
 */
export function regionLeagueRange(team: TeamRanks): LeagueRange | undefined {
  const { regionRank, regionTeamCount } = team;
  if (!isDefinedRank(regionRank) || regionTeamCount == null) return undefined;
  return getLeagueRange(regionRank, regionTeamCount);
}
