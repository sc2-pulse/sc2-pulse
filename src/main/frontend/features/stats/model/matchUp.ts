// Match-up stats from balance report films (legacy StatsUtil
// `loadMapStatsFilmModel`, `transformMapStatsFilm`, `deriveMapFilmSummary`,
// `deriveMapFilmDuration`, `calculateMapFrame`, `getWinRateFoV`).

import {
  addObjectColumns,
  addObjects,
  concatObject,
  mergeObjects,
  type SummedRecord,
} from "../../../core/domain/collections";
import { enumOfId } from "../../../core/domain/enumUtil";
import {
  LEAGUE,
  LEAGUE_TIER,
  RACE,
  TEAM_FORMAT,
  type League,
  type LeagueTier,
  type Race,
  type TeamFormat,
} from "../../../core/domain/enums";
import { parseMatchUp } from "../../../core/domain/ladder";
import type { LadderMapStatsFilm } from "../../../core/queries/stats";

/** Frames 0..29: match duration steps of one minute. */
export const MAP_STATS_FILM_MAX_FRAME = 29;
export const DEFAULT_GROUP_DURATION = 3;
export const DEFAULT_WIN_RATE_HIGHLIGHT_THRESHOLD = 5;
export const DEFAULT_WIN_RATE_FOV = 15;
const WIN_RATE_FOV_OFFSET = 2;

const PROPERTY_NAMES = ["wins", "games"] as const;

export interface LeagueAndTier {
  readonly league: League;
  readonly tier: LeagueTier;
}

/** "leagueId,tierId" setting values; invalid ones are skipped. */
export function parseLeagueAndTiers(
  values: readonly string[],
): LeagueAndTier[] {
  return values.flatMap((value) => {
    const [league, tier] = value.split(",").map(Number);
    try {
      return [
        {
          league: enumOfId(league ?? Number.NaN, LEAGUE),
          tier: enumOfId(tier ?? Number.NaN, LEAGUE_TIER),
        },
      ];
    } catch {
      return [];
    }
  });
}

/** Cross-tier stats are only available for a single tier. */
export function crossTierValues(
  leagueAndTiers: readonly LeagueAndTier[],
  crossTier: boolean,
): boolean[] {
  return leagueAndTiers.length > 1 || !crossTier ? [false] : [false, true];
}

/** Match-up stats exist for 1v1 only. */
export function matchUpStatsAvailable(teamFormat: TeamFormat): boolean {
  return teamFormat === TEAM_FORMAT._1V1;
}

/** Films of all tiers in one; null if no tier has frames. */
export function mergeFilms(
  films: readonly LadderMapStatsFilm[],
): LadderMapStatsFilm | null {
  const merged: Record<string, unknown> = {};
  for (const film of films)
    if ((film.frames?.length ?? 0) > 0) concatObject({ ...film }, merged);
  return merged["frames"] === undefined ? null : merged;
}

export interface MapFrame {
  readonly wins: number | null;
  readonly games: number | null;
  /** Percent. */
  readonly winRate: number | null;
}

/** Empty frames have no values. */
export function mapFrame(
  sum: Readonly<Record<string, number | null>>,
): MapFrame {
  const games = sum["games"] ?? null;
  if (games === null || games === 0)
    return { wins: null, games: null, winRate: null };
  const wins = sum["wins"] ?? null;
  return { wins, games, winRate: (Number(wins) / games) * 100 };
}

/** Match-up ("TvZ") → map name → its frames, summed over the films. */
type ResolvedFilms = Map<
  string,
  Map<string, { frames: SummedRecord[]; unknownDuration: SummedRecord }>
>;

/** Summed frames of every match-up and map (legacy `transformMapStatsFilm`). */
export function resolveFilms(film: LadderMapStatsFilm): ResolvedFilms {
  const films = film.films ?? {};
  const frames = new Map<number, SummedRecord[]>();
  const unknownDuration = new Map<number, SummedRecord[]>();
  for (const id of Object.keys(films)) {
    frames.set(
      Number(id),
      new Array<SummedRecord>(MAP_STATS_FILM_MAX_FRAME + 1),
    );
    unknownDuration.set(Number(id), []);
  }
  for (const frame of film.frames ?? []) {
    const { number } = frame;
    const filmFrames = frames.get(frame.mapStatsFilmId);
    if (filmFrames === undefined) continue;
    const record = { wins: frame.wins, games: frame.games };
    if (number != null && number < filmFrames.length)
      filmFrames[number] = record;
    else unknownDuration.get(frame.mapStatsFilmId)?.push(record);
  }

  const resolved: ResolvedFilms = new Map();
  const specMaps = new Map<number, Map<number, number[]>>();
  for (const [id, mapFilm] of Object.entries(films)) {
    const maps =
      specMaps.get(mapFilm.mapStatsFilmSpecId) ?? new Map<number, number[]>();
    specMaps.set(mapFilm.mapStatsFilmSpecId, maps);
    maps.set(mapFilm.mapId, [...(maps.get(mapFilm.mapId) ?? []), Number(id)]);
  }
  for (const [specId, maps] of specMaps) {
    const spec = film.specs?.[String(specId)];
    if (spec === undefined) continue;
    const matchUp = `${spec.race.charAt(0)}v${spec.versusRace.charAt(0)}`;
    // Legacy replaced match-ups of several specs.
    const resolvedMaps = new Map<
      string,
      { frames: SummedRecord[]; unknownDuration: SummedRecord }
    >();
    resolved.set(matchUp, resolvedMaps);
    for (const [mapId, filmIds] of maps) {
      const mapName = film.maps?.[String(mapId)]?.name ?? String(mapId);
      resolvedMaps.set(mapName, {
        frames: addObjectColumns(
          filmIds.map((filmId) => frames.get(filmId) ?? []),
          PROPERTY_NAMES,
        ),
        unknownDuration: addObjects(
          filmIds.flatMap((filmId) => unknownDuration.get(filmId) ?? []),
          PROPERTY_NAMES,
        ),
      });
    }
  }
  return resolved;
}

export interface MatchUpSeries {
  readonly race: Race;
  readonly versusRace: Race;
  /** "TvZ" */
  readonly name: string;
}

export interface MatchUpSummary extends MatchUpSeries {
  /** By map name. */
  readonly values: readonly { category: string; value: MapFrame }[];
}

function sortedSeries<T extends MatchUpSeries>(series: T[]): T[] {
  return series.sort(
    (a, b) =>
      a.race.order - b.race.order || a.versusRace.order - b.versusRace.order,
  );
}

/** Every match-up's maps, all durations included. */
export function matchUpSummary(resolved: ResolvedFilms): MatchUpSummary[] {
  return sortedSeries(
    Array.from(resolved, ([name, maps]) => {
      const [race, versusRace] = parseMatchUp(name);
      return {
        race,
        versusRace,
        name,
        values: Array.from(maps, ([category, map]) => ({
          category,
          value: mapFrame(
            addObjects([...map.frames, map.unknownDuration], PROPERTY_NAMES),
          ),
        })),
      };
    }),
  );
}

export interface MatchUpDurationSeries extends MatchUpSeries {
  readonly winRate: readonly (number | null)[];
  readonly games: readonly (number | null)[];
}

export interface MatchUpDuration {
  /** Start of each group in minutes: "0", "3", ... */
  readonly labels: readonly string[];
  readonly series: readonly MatchUpDurationSeries[];
}

/** Every match-up's frames, all maps included, `mergeFactor` minutes each. */
export function matchUpDuration(
  resolved: ResolvedFilms,
  mergeFactor: number,
): MatchUpDuration {
  const series = sortedSeries(
    Array.from(resolved, ([name, maps]) => {
      const [race, versusRace] = parseMatchUp(name);
      const frames = mergeObjects(
        addObjectColumns(
          Array.from(maps.values(), (map) => map.frames),
          PROPERTY_NAMES,
        ),
        PROPERTY_NAMES,
        mergeFactor,
      ).map(mapFrame);
      return {
        race,
        versusRace,
        name,
        winRate: frames.map((frame) => frame.winRate),
        games: frames.map((frame) => frame.games),
      };
    }),
  );
  const length = series[0]?.winRate.length ?? 0;
  return {
    labels: Array.from({ length }, (_, i) => String(i * mergeFactor)),
    series,
  };
}

/** Random's series are colored by the opponent, other series by race. */
const RANDOM_SERIES_COLORS: ReadonlyMap<Race, string> = new Map<Race, string>([
  [RACE.TERRAN, "neutral"],
  [RACE.PROTOSS, "new"],
  [RACE.ZERG, "old"],
]);

/** Chart color names of duration series. */
export function durationSeriesColor(series: MatchUpSeries): string {
  return series.race === RACE.RANDOM
    ? (RANDOM_SERIES_COLORS.get(series.versusRace) ?? series.race.name)
    : series.race.name;
}

/**
 * Half the win rate chart's y range: the setting if positive, otherwise the
 * largest deviation from 50 plus a margin. Gaps are ignored (legacy counted
 * them as 0, a deviation of 50).
 */
export function winRateFov(
  setting: number,
  series: readonly MatchUpDurationSeries[],
): number {
  if (setting > 0) return setting;
  const deviations = series
    .flatMap((s) => s.winRate)
    .filter((value) => value !== null)
    .map((value) => Math.abs(value - 50));
  return (
    Math.ceil(deviations.length === 0 ? 0 : Math.max(...deviations)) +
    WIN_RATE_FOV_OFFSET
  );
}
