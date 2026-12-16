// Team helpers ported from legacy TeamUtil.js.

import {
  LEAGUE,
  RACE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
  TIER_RANGE,
  type Race,
  type TeamFormat,
} from "./enums";
import { enumOfId, enumOfName } from "./enumUtil";
import {
  getLeagueRange,
  GRANDMASTER_TEAM_COUNT,
  type LeagueRange,
} from "./ladder";
import { unmaskName, type UnmaskableMember } from "./player";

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
  return teamsHistoryHref(contextPath, [team]);
}

/** Legacy `TeamUtil.getTeamMmrHistoryHref`. */
export function teamsHistoryHref(
  contextPath: string,
  teams: readonly TeamLegacyUidSource[],
): string {
  const params = new URLSearchParams([
    ["type", "team-mmr"],
    ...teams.map((team) => ["teamLegacyUid", teamLegacyUid(team)]),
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

/** Games by race of a team member. */
export interface RaceGames {
  readonly terranGamesPlayed?: number | null;
  readonly protossGamesPlayed?: number | null;
  readonly zergGamesPlayed?: number | null;
  readonly randomGamesPlayed?: number | null;
}

/** Legacy `TeamUtil.getFavoriteRace`: most games, terran on ties. */
export function favoriteRace(member: RaceGames): Race {
  let result: Race = RACE.TERRAN;
  let highestCount = member.terranGamesPlayed ?? 0;
  for (const race of Object.values(RACE)) {
    const games = member[`${race.name}GamesPlayed`] ?? 0;
    if (games > highestCount) {
      result = race;
      highestCount = games;
    }
  }
  return result;
}

export interface TeamNameSource {
  readonly id?: number | null;
  readonly queueType?: number | null;
  readonly members?: readonly (UnmaskableMember & RaceGames)[] | null;
}

/**
 * Legacy `TeamUtil.generateTeamName`: "1V1, Name(masked name, r), id", the
 * masked name only if it differs.
 */
export function teamName(team: TeamNameSource, includeId = true): string {
  const parts: string[] = [enumOfId(team.queueType ?? 0, TEAM_FORMAT).name];
  for (const member of team.members ?? []) {
    const { unmaskedName, maskedName } = unmaskName(member);
    const masked =
      maskedName.toLowerCase() !== unmaskedName.toLowerCase()
        ? `${maskedName}, `
        : "";
    parts.push(
      `${unmaskedName}(${masked}${favoriteRace(member).name.substring(0, 1)})`,
    );
  }
  if (includeId) parts.push(String(team.id));
  return parts.join(", ");
}

/** Legacy `TeamUtil.getRegion`: the teams' only region, else the default. */
export function teamsRegion(
  teams: readonly { readonly region: string }[],
  defaultRegion: string = REGION.EU.fullName,
): string {
  const regions = new Set(teams.map((team) => team.region));
  const [region] = regions;
  return regions.size === 1 && region !== undefined ? region : defaultRegion;
}

/** Option text of a queue: Java `TeamFormat.getName()` (legacy `team-format-options`). */
export const TEAM_FORMAT_NAMES: Readonly<
  Record<TeamFormat["fullName"], string>
> = Object.freeze({
  LOTV_1V1: "1v1",
  LOTV_2V2: "2v2",
  LOTV_3V3: "3v3",
  LOTV_4V4: "4v4",
  LOTV_ARCHON: "Archon",
});
