// The selected season's league stats: race by league (Race tab) and league
// by region (League tab). Legacy StatsUtil `updateLadderStatsCurrentRaceView`,
// `updateLadderStatsCurrentLeagueView`.

import type { ChartTable } from "../../../core/charts/datasets";
import { enumOfId, findEnumOfName } from "../../../core/domain/enumUtil";
import {
  LADDER_RACE_STATS_TYPE,
  LEAGUE,
  RACE,
  REGION,
  TEAM_FORMAT,
  type LadderRaceStatsType,
  type TeamFormat,
} from "../../../core/domain/enums";
import type { LadderLeagueStats } from "../../../core/queries/stats";
import { LEAGUE_ORDER, RACE_ORDER } from "./activity";
import { colRowTable, type ColRowData } from "./tables";

type LeagueStats = LadderLeagueStats["leagueStats"];
type RaceStatsKey = `${"terran" | "protoss" | "zerg" | "random"}${
  "GamesPlayed" | "TeamCount"}`;

const RACES = Object.values(RACE);

export const RACE_TEAM_COUNT_MESSAGE =
  "Only in 1v1 mode each race has a separate team. Team can have multiple " +
  "races in other modes(2v2, 3v3, 4v4, Archon).";

/** Race team counts are only meaningful in 1v1 (legacy `setRaceStatsStatus`). */
export function raceStatsAvailable(
  type: LadderRaceStatsType,
  teamFormat: TeamFormat,
): boolean {
  return (
    type !== LADDER_RACE_STATS_TYPE.TEAM_COUNT ||
    teamFormat === TEAM_FORMAT._1V1
  );
}

function raceValue(
  stats: LeagueStats,
  race: (typeof RACES)[number],
  type: LadderRaceStatsType,
): number {
  const key: RaceStatsKey = `${race.name}${type.parameterSuffix}`;
  return stats[key] ?? 0;
}

/** League stats grouped by region, in response order. */
function byRegion(
  leagueStats: readonly LadderLeagueStats[],
): Map<string, LadderLeagueStats[]> {
  const regions = new Map<string, LadderLeagueStats[]>();
  for (const stats of leagueStats) {
    const list = regions.get(stats.season.region) ?? [];
    list.push(stats);
    regions.set(stats.season.region, list);
  }
  return regions;
}

const leagueName = (stats: LadderLeagueStats) =>
  enumOfId(stats.league.type, LEAGUE).name;

export interface RaceLeagueTables {
  readonly global: ChartTable<string>;
  /** By lowercase region name ("us"). */
  readonly regions: ReadonlyMap<string, ChartTable<string>>;
}

/**
 * Race distribution of each league in percent. Normalized: relative to each
 * race's total, so races of different popularity compare; deviation: minus
 * the ideal share (100 / race count).
 */
export function raceLeagueTables(
  leagueStats: readonly LadderLeagueStats[],
  type: LadderRaceStatsType,
  normalized: boolean,
  deviation: boolean,
): RaceLeagueTables {
  const regions = byRegion(leagueStats);
  const raceRegionTotals = new Map<string, Map<string, number>>(
    RACES.map((race) => [
      race.name,
      new Map(
        Array.from(regions, ([region, list]) => [
          region,
          list.reduce(
            (total, s) => total + raceValue(s.leagueStats, race, type),
            0,
          ),
        ]),
      ),
    ]),
  );
  const raceTotals = new Map<string, number>(
    Array.from(raceRegionTotals, ([race, totals]) => [
      race,
      [...totals.values()].reduce((a, b) => a + b, 0),
    ]),
  );
  const offset = normalized && deviation ? 100 / RACES.length : 0;

  const globalLeagues: ColRowData = new Map();
  const regionTables = new Map<string, ChartTable<string>>();
  for (const [region, list] of regions) {
    const regionLeagues: ColRowData = new Map();
    for (const stats of list) {
      const league = leagueName(stats);
      const total = RACES.reduce(
        (sum, race) => sum + raceValue(stats.leagueStats, race, type),
        0,
      );
      const globalLeague =
        globalLeagues.get(league) ?? new Map<string, number | null>();
      globalLeagues.set(league, globalLeague);
      const shares = new Map<string, number | null>();
      for (const race of RACES) {
        const value = raceValue(stats.leagueStats, race, type);
        // Legacy skipped zero values: no column, or NaN once normalized.
        if (value === 0) continue;
        globalLeague.set(race.name, (globalLeague.get(race.name) ?? 0) + value);
        shares.set(
          race.name,
          normalized
            ? value /
                (raceRegionTotals.get(race.name)?.get(region) ?? Number.NaN)
            : (value / total) * 100,
        );
      }
      if (normalized) {
        const shareSum = [...shares.values()].reduce<number>(
          (a, b) => a + (b ?? 0),
          0,
        );
        for (const race of RACES) {
          const share = shares.get(race.name);
          shares.set(
            race.name,
            share === undefined || share === null
              ? Number.NaN
              : (share / shareSum) * 100 - offset,
          );
        }
      }
      regionLeagues.set(league, shares);
    }
    const regionName =
      findEnumOfName(region, REGION)?.name ?? region.toLowerCase();
    regionTables.set(regionName, colRowTable(regionLeagues, RACE_ORDER));
  }

  for (const games of globalLeagues.values()) {
    if (normalized)
      for (const [race, value] of games)
        games.set(race, (value ?? 0) / (raceTotals.get(race) ?? Number.NaN));
    const total = [...games.values()].reduce<number>((a, b) => a + (b ?? 0), 0);
    for (const [race, value] of games)
      games.set(race, ((value ?? 0) / total) * 100 - offset);
  }
  return {
    global: colRowTable(globalLeagues, RACE_ORDER),
    regions: regionTables,
  };
}

/** Team count of each league in percent of the region's teams. */
export function leagueRegionTable(
  leagueStats: readonly LadderLeagueStats[],
): ChartTable<string> {
  const data: ColRowData = new Map();
  for (const [region, list] of byRegion(leagueStats)) {
    const teams = new Map(
      list.map((stats) => [leagueName(stats), stats.leagueStats.teamCount]),
    );
    const total = [...teams.values()].reduce((a, b) => a + b, 0);
    data.set(
      findEnumOfName(region, REGION)?.name ?? region,
      new Map(
        Array.from(teams, ([league, count]) => [league, (count / total) * 100]),
      ),
    );
  }
  return colRowTable(data, LEAGUE_ORDER);
}

/** "s1": the season of the stats, if any. */
export function currentSeasonLabel(
  leagueStats: readonly LadderLeagueStats[],
): string {
  const season = leagueStats[0]?.season.pulseSeasonId;
  return season == null ? "" : `s${String(season)}`;
}
