// Data parts of legacy SeasonUtil.js. Legacy mutated API
// objects in place and kept the result in `Session.currentSeasons*`; here the
// functions return new values and take "now" explicitly.

import { stDev } from "./numbers";
import { groupBy } from "./collections";
import { DAY_MILLIS } from "../time/clock";
import { parseIsoDateOrDateTime, parseIsoDateTime } from "../time/isoDate";

/** The API season fields used here. */
export interface SeasonData {
  readonly region: string;
  readonly year: number;
  readonly number: number;
  readonly pulseSeasonId?: number | null;
  readonly start: string;
  readonly end: string;
}

export type SeasonWithMeta<S extends SeasonData = SeasonData> = Omit<
  S,
  "start" | "end"
> & {
  readonly start: Date;
  readonly end: Date;
  /** The end, or now if the season hasn't ended yet. */
  readonly nowOrEnd: Date;
  readonly durationProgress: number;
  readonly daysProgress: number;
  readonly descriptiveName: string;
};

/**
 * "2020 season 4 (44) (11.2020)". The month is today's for unfinished seasons
 * (legacy behavior).
 */
export function describeSeason(
  season: Pick<SeasonData, "year" | "number" | "pulseSeasonId"> & {
    readonly end: Date;
  },
  nowMillis: number,
  monthDateFormat: Intl.DateTimeFormat,
): string {
  const endDate =
    season.end.getTime() - nowMillis > 0 ? new Date(nowMillis) : season.end;
  return (
    `${String(season.year)} season ${String(season.number)} ` +
    `(${String(season.pulseSeasonId)}) (${monthDateFormat.format(endDate)})`
  );
}

/**
 * A season's name in page titles, the same on the server (Java
 * `AppHeadTexts.seasonName`) and in every browser: "2025 season 4 (62)
 * (12/2025)", the UTC month of the latest end among the id's regional
 * seasons, today's month if it hasn't ended yet.
 *
 * @returns null if no season has the id
 */
export function titleSeasonName(
  seasons: readonly Pick<
    SeasonData,
    "year" | "number" | "pulseSeasonId" | "end"
  >[],
  pulseSeasonId: number,
  nowMillis: number,
): string | null {
  let latest: (typeof seasons)[number] | undefined;
  let latestEnd = 0;
  for (const season of seasons) {
    if (season.pulseSeasonId !== pulseSeasonId) continue;
    const end = parseIsoDateTime(season.end).getTime();
    // The first of equal ends, like Java's `Stream.max`.
    if (latest === undefined || end > latestEnd) {
      latest = season;
      latestEnd = end;
    }
  }
  if (latest === undefined) return null;
  const month = new Date(latestEnd > nowMillis ? nowMillis : latestEnd);
  return (
    `${String(latest.year)} season ${String(latest.number)} ` +
    `(${String(pulseSeasonId)}) ` +
    `(${String(month.getUTCMonth() + 1).padStart(2, "0")}/` +
    `${String(month.getUTCFullYear())})`
  );
}

/** Legacy `SeasonUtil.updateSeasonMeta`. */
export function withSeasonMeta<S extends SeasonData>(
  season: S,
  nowMillis: number,
  monthDateFormat: Intl.DateTimeFormat,
): SeasonWithMeta<S> {
  const start = parseIsoDateOrDateTime(season.start);
  const end = parseIsoDateOrDateTime(season.end);
  const nowOrEnd = nowMillis - end.getTime() < 0 ? new Date(nowMillis) : end;
  const durationProgress = nowOrEnd.getTime() - start.getTime();
  return {
    ...season,
    start,
    end,
    nowOrEnd,
    durationProgress,
    daysProgress: durationProgress / DAY_MILLIS,
    descriptiveName: describeSeason(
      { ...season, end },
      nowMillis,
      monthDateFormat,
    ),
  };
}

type SeasonId = number | null | undefined;

export interface SeasonIndex<S> {
  /** Seasons of the region with the most seasons, newest first as sent. */
  readonly seasons: readonly S[];
  readonly byRegion: ReadonlyMap<string, ReadonlyMap<SeasonId, readonly S[]>>;
  /** Seasons by id of the region with the most seasons. */
  readonly byId: ReadonlyMap<SeasonId, readonly S[]>;
}

function largest<T extends { readonly length: number } | { size: number }>(
  values: Iterable<T>,
): T {
  const size = (v: T) => ("length" in v ? v.length : v.size);
  let max: T | undefined;
  // Legacy reduce kept the later of equal-size values.
  for (const value of values)
    if (max === undefined || !(size(max) > size(value))) max = value;
  if (max === undefined) throw new Error("No seasons");
  return max;
}

/** Legacy `SeasonUtil.updateSeasons` (without the DOM part). */
export function indexSeasons<
  S extends Pick<SeasonData, "region" | "pulseSeasonId">,
>(seasons: readonly S[]): SeasonIndex<S> {
  const regionSeasons = groupBy(seasons, (s) => s.region);
  const byRegion = new Map<string, Map<SeasonId, S[]>>();
  for (const [region, list] of regionSeasons)
    byRegion.set(
      region,
      groupBy(list, (s) => s.pulseSeasonId),
    );
  return {
    seasons: largest(regionSeasons.values()),
    byRegion,
    byId: largest(byRegion.values()),
  };
}

/**
 * The current season's id: the newest one of the region with the most seasons,
 * the first in the season select. Null without seasons.
 */
export function currentSeasonId(
  seasons: readonly Pick<SeasonData, "region" | "pulseSeasonId">[],
): number | null {
  if (seasons.length === 0) return null;
  return indexSeasons(seasons).seasons[0]?.pulseSeasonId ?? null;
}

/** Legacy `SeasonUtil.isCurrentSeason`: the max season id. */
export function maxSeasonId(byId: ReadonlyMap<SeasonId, unknown>): number {
  return Math.max(...Array.from(byId.keys(), Number));
}

/**
 * Ids of seasons that are abnormally short: shorter than the mean by more
 * than one population standard deviation. Long seasons are ignored.
 */
export function calculateAbnormalSeasons(
  seasons: readonly Pick<
    SeasonWithMeta,
    "durationProgress" | "pulseSeasonId"
  >[],
): Set<SeasonId> {
  const durations = seasons.map((s) => s.durationProgress);
  const meanDuration = durations.reduce((p, c) => p + c, 0) / durations.length;
  const threshold = -stDev(durations, true);
  return new Set(
    seasons
      .filter((season) => season.durationProgress - meanDuration < threshold)
      .map((season) => season.pulseSeasonId),
  );
}
