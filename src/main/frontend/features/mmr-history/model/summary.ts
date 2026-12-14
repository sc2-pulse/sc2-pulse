// Team history summaries of the MMR history section, ported from legacy
// MmrHistory.js (`updateSummaryModel`, `updateSummaryWithTeams`,
// `createTierProgress`).

import {
  LEAGUE,
  TEAM_HISTORY_SUMMARY_COLUMN as SUMMARY_COLUMN,
  TIER_RANGE,
  type League,
  type TeamHistorySummaryColumn,
} from "../../../core/domain/enums";
import {
  getLeagueRange,
  GRANDMASTER_TEAM_COUNT,
} from "../../../core/domain/ladder";
import type { TeamHistorySummary } from "../../../core/queries/teamHistories";
import type { LadderTeam } from "../../../core/queries/teams";

/** Numeric summary table columns (both y axes, legacy). */
export const NUMERIC_SUMMARY_COLUMNS: readonly TeamHistorySummaryColumn[] = [
  SUMMARY_COLUMN.GAMES,
  SUMMARY_COLUMN.RATING_LAST,
  SUMMARY_COLUMN.RATING_AVG,
  SUMMARY_COLUMN.RATING_MAX,
];

/** Columns of the tier progress table. */
export const PROGRESS_SUMMARY_COLUMNS: readonly TeamHistorySummaryColumn[] = [
  SUMMARY_COLUMN.REGION_RANK_LAST,
  SUMMARY_COLUMN.REGION_TEAM_COUNT_LAST,
];

export const SUMMARY_COLUMNS: readonly TeamHistorySummaryColumn[] = [
  ...NUMERIC_SUMMARY_COLUMNS,
  ...PROGRESS_SUMMARY_COLUMNS,
];

type SummaryColumnName = TeamHistorySummaryColumn["fullName"];

export interface SummaryRow {
  readonly legacyUid: string;
  readonly values: Readonly<Partial<Record<SummaryColumnName, number | null>>>;
}

/**
 * Rows by max MMR descending; the region rank of current teams replaces the
 * last one (legacy `updateSummaryWithTeams`).
 */
export function summaryRows(
  summaries: readonly TeamHistorySummary[],
  currentTeams: readonly LadderTeam[],
): SummaryRow[] {
  const teams = new Map(currentTeams.map((team) => [team.legacyUid, team]));
  return (
    summaries
      .map((summary) => {
        const legacyUid = summary.staticData.LEGACY_UID ?? "";
        const team = teams.get(legacyUid);
        return {
          legacyUid,
          values: {
            ...summary.summary,
            ...(team !== undefined && {
              REGION_RANK_LAST: team.regionRank ?? null,
              REGION_TEAM_COUNT_LAST: team.regionTeamCount ?? null,
            }),
          },
        };
      })
      // Legacy subtraction: a null max counts as 0.
      .sort((a, b) => (b.values.RATING_MAX ?? 0) - (a.values.RATING_MAX ?? 0))
  );
}

/** Legacy `MMR_Y_SUMMARY_COLUMN_FORMATTERS`: the average is floored. */
export function summaryCellText(
  column: TeamHistorySummaryColumn,
  value: number | null | undefined,
): string {
  if (value == null) return "";
  return String(
    column === SUMMARY_COLUMN.RATING_AVG ? Math.floor(value) : value,
  );
}

export interface TierPosition {
  readonly league: League;
  readonly tierType: number;
}

/** Progress from the current tier to the next one. */
export interface TierProgress {
  readonly current: TierPosition;
  readonly next: TierPosition;
  readonly min: number;
  readonly max: number;
  readonly value: number;
  /** 0-100. */
  readonly percent: number;
}

/**
 * Legacy `createTierProgress`: top% progress through the tier, rank progress
 * for Grandmasters. Null without a rank or outside of the team count.
 */
export function tierProgress(
  rank: number | null | undefined,
  teamCount: number | null | undefined,
): TierProgress | null {
  if (rank == null || teamCount == null) return null;
  const leagueRange = getLeagueRange(rank, teamCount);
  if (leagueRange === undefined) return null;
  const range = Object.values(TIER_RANGE).find(
    (tier) =>
      tier.league === leagueRange.league &&
      tier.tierType === leagueRange.tierType,
  );
  let next: TierPosition;
  let min: number;
  let max: number;
  let value: number;
  if (range === undefined) {
    next = { league: LEAGUE.GRANDMASTER, tierType: 0 };
    min = GRANDMASTER_TEAM_COUNT;
    max = 1;
    value = rank;
  } else {
    const nextRange =
      range.league === LEAGUE.MASTER && range.tierType === 0
        ? {
            league: LEAGUE.GRANDMASTER,
            tierType: 0,
            bottomThreshold: (GRANDMASTER_TEAM_COUNT / teamCount) * 100,
          }
        : Object.values(TIER_RANGE).find((r) => r.order === range.order - 1);
    if (nextRange === undefined) return null;
    next = nextRange;
    min = range.bottomThreshold;
    max = nextRange.bottomThreshold;
    value = (rank / teamCount) * 100;
  }
  return {
    current: { league: leagueRange.league, tierType: leagueRange.tierType },
    next: { league: next.league, tierType: next.tierType },
    min,
    max,
    value,
    percent: (Math.abs(value - min) / Math.abs(max - min)) * 100,
  };
}
