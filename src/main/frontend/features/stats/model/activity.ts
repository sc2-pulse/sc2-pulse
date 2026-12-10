// Per-season stats of the Activity, Race, League and Region tabs (legacy
// StatsUtil `updateQueueStatsPlayerCount`, `updateQueueStatsActivity`,
// `updateLadderStatsView`, `filterStats`, `applyUserSettings`,
// `calculateDailyStats`).

import type { ChartTable } from "../../../core/charts/datasets";
import { enumOfId, findEnumOfName } from "../../../core/domain/enumUtil";
import {
  AGE_DISTRIBUTION,
  INTENSITY,
  LEAGUE,
  RACE,
  REGION,
  type LadderRaceStatsType,
} from "../../../core/domain/enums";
import { calculatePercentage } from "../../../core/domain/numbers";
import type {
  LadderStatsResult,
  QueueStats,
} from "../../../core/queries/stats";
import type { StatsSeasons } from "./seasons";
import { colRowTable, orderComparator, type ColRowData } from "./tables";

/** Season id → column → value. */
type SeasonValues = Map<number, Map<string, number | null>>;

export interface SeasonFilter {
  readonly removeCurrent: boolean;
  readonly removeAbnormal: boolean;
}

/** A total and its daily rate (legacy "global" and "day" tables). */
export interface TotalAndDaily {
  readonly total: ChartTable<string>;
  readonly daily: ChartTable<string>;
}

export interface QueueStatsTables {
  /** global, old, new players */
  readonly playerCount: TotalAndDaily;
  /** low, medium, high activity players */
  readonly activityTier: TotalAndDaily;
}

export interface LadderStatsTables {
  readonly gamesPlayed: TotalAndDaily;
  readonly teamCount: TotalAndDaily;
}

type DistributionParameter = keyof LadderStatsResult;

const AGE_ORDER = orderComparator(
  (name) => findEnumOfName(name, AGE_DISTRIBUTION)?.order ?? 0,
);
const INTENSITY_ORDER = orderComparator(
  (name) => findEnumOfName(name, INTENSITY)?.order ?? 0,
);

/** Nulls the values of filtered seasons, keeping their rows. */
function filterSeasons(
  values: SeasonValues,
  seasons: StatsSeasons,
  filter: SeasonFilter,
): SeasonValues {
  const removed = (seasonId: number) =>
    (filter.removeCurrent && seasons.isCurrent(seasonId)) ||
    (filter.removeAbnormal && seasons.isAbnormal(seasonId));
  return new Map(
    Array.from(values, ([seasonId, row]) => [
      seasonId,
      removed(seasonId)
        ? new Map(Array.from(row.keys(), (header) => [header, null]))
        : row,
    ]),
  );
}

function byName(values: SeasonValues, seasons: StatsSeasons): ColRowData {
  return new Map(
    Array.from(values, ([seasonId, row]) => [seasons.name(seasonId), row]),
  );
}

function totalAndDaily(
  values: SeasonValues,
  seasons: StatsSeasons,
  compareHeaders?: (a: string, b: string) => number,
): TotalAndDaily {
  const daily: SeasonValues = new Map(
    Array.from(values, ([seasonId, row]) => [
      seasonId,
      new Map(
        Array.from(row, ([header, value]) => [
          header,
          value === null
            ? null
            : Math.round(value / seasons.daysProgress(seasonId)),
        ]),
      ),
    ]),
  );
  return {
    total: colRowTable(byName(values, seasons), compareHeaders),
    daily: colRowTable(byName(daily, seasons), compareHeaders),
  };
}

/** Seasons in ascending order, like legacy objects keyed by season ids. */
function ascending<T extends { readonly season: number }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => a.season - b.season);
}

export function queueStatsTables(
  queueStats: readonly QueueStats[],
  seasons: StatsSeasons,
  filter: SeasonFilter,
): QueueStatsTables {
  const playerCount: SeasonValues = new Map();
  const activity: SeasonValues = new Map();
  queueStats.forEach((stats, index) => {
    const previous = queueStats[index - 1];
    const newPlayers =
      previous === undefined
        ? stats.playerBase
        : stats.playerBase - previous.playerBase;
    playerCount.set(
      stats.season,
      new Map([
        ["new", newPlayers],
        ["old", stats.playerCount - newPlayers],
        ["global", stats.playerCount],
      ]),
    );
    activity.set(
      stats.season,
      new Map([
        ["low", stats.lowActivityPlayerCount],
        ["medium", stats.mediumActivityPlayerCount],
        ["high", stats.highActivityPlayerCount],
      ]),
    );
  });
  return {
    playerCount: totalAndDaily(
      sortedBySeason(filterSeasons(playerCount, seasons, filter)),
      seasons,
      AGE_ORDER,
    ),
    activityTier: totalAndDaily(
      sortedBySeason(filterSeasons(activity, seasons, filter)),
      seasons,
      INTENSITY_ORDER,
    ),
  };
}

function sortedBySeason(values: SeasonValues): SeasonValues {
  return new Map([...values].sort(([a], [b]) => a - b));
}

function sum(values: Readonly<Record<string, number>> | null | undefined) {
  return Object.values(values ?? {}).reduce((a, b) => a + b, 0);
}

function seasonEntries(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
): [number, LadderStatsResult][] {
  return ascending(
    Object.entries(ladderStats).map(([season, stats]) => ({
      season: Number(season),
      stats,
    })),
  ).map(({ season, stats }) => [season, stats]);
}

/**
 * @param matchParticipants games are divided by it and rounded (legacy
 * "games played" setting: a match counts once, not per participant), 1 keeps
 * them
 */
export function ladderStatsTables(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
  seasons: StatsSeasons,
  filter: SeasonFilter,
  matchParticipants: number,
): LadderStatsTables {
  const gamesPlayed: SeasonValues = new Map();
  const teamCount: SeasonValues = new Map();
  for (const [season, stats] of seasonEntries(ladderStats)) {
    gamesPlayed.set(
      season,
      new Map([["global", sum(stats.regionGamesPlayed)]]),
    );
    teamCount.set(season, new Map([["global", sum(stats.regionTeamCount)]]));
  }
  const games = filterSeasons(gamesPlayed, seasons, filter);
  const matches: SeasonValues =
    matchParticipants === 1
      ? games
      : new Map(
          Array.from(games, ([season, row]) => [
            season,
            new Map(
              Array.from(row, ([header, value]) => [
                header,
                value === null ? null : Math.round(value / matchParticipants),
              ]),
            ),
          ]),
        );
  return {
    gamesPlayed: totalAndDaily(matches, seasons),
    teamCount: totalAndDaily(
      filterSeasons(teamCount, seasons, filter),
      seasons,
    ),
  };
}

const RACE_ORDER = orderComparator(
  (name) => findEnumOfName(name, RACE)?.order ?? 0,
);
const REGION_ORDER = orderComparator(
  (name) => findEnumOfName(name, REGION)?.order ?? 0,
);
const LEAGUE_ORDER = orderComparator(
  (name) => findEnumOfName(name, LEAGUE)?.order ?? 0,
);

/**
 * Each season's distribution of a parameter in whole percent, columns named
 * like the chart colors ("terran", "us", "gold").
 */
function distribution(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
  seasons: StatsSeasons,
  parameter: DistributionParameter,
  columnName: (key: string) => string,
  compareHeaders: (a: string, b: string) => number,
): ChartTable<string> {
  const data: ColRowData = new Map();
  for (const [season, stats] of seasonEntries(ladderStats)) {
    const values = stats[parameter] ?? {};
    const total = sum(values);
    data.set(
      seasons.name(season),
      new Map(
        Object.entries(values).map(([key, value]) => [
          columnName(key),
          calculatePercentage(value, total),
        ]),
      ),
    );
  }
  return colRowTable(data, compareHeaders);
}

const raceName = (key: string) => findEnumOfName(key, RACE)?.name ?? key;
const regionName = (key: string) => findEnumOfName(key, REGION)?.name ?? key;
const leagueName = (key: string) => enumOfId(Number(key), LEAGUE).name;

export function raceDistribution(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
  seasons: StatsSeasons,
  type: LadderRaceStatsType,
): ChartTable<string> {
  const parameter =
    type.parameterSuffix === "GamesPlayed"
      ? "raceGamesPlayed"
      : "raceTeamCount";
  return distribution(ladderStats, seasons, parameter, raceName, RACE_ORDER);
}

export function regionDistribution(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
  seasons: StatsSeasons,
  parameter: "regionGamesPlayed" | "regionTeamCount",
): ChartTable<string> {
  return distribution(
    ladderStats,
    seasons,
    parameter,
    regionName,
    REGION_ORDER,
  );
}

export function leagueDistribution(
  ladderStats: Readonly<Record<string, LadderStatsResult>>,
  seasons: StatsSeasons,
  parameter: "leagueGamesPlayed" | "leagueTeamCount",
): ChartTable<string> {
  return distribution(
    ladderStats,
    seasons,
    parameter,
    leagueName,
    LEAGUE_ORDER,
  );
}

export { LEAGUE_ORDER, RACE_ORDER, REGION_ORDER };
