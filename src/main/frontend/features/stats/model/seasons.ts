// Season lookups of the stats charts (legacy SeasonUtil `seasonIdTranslator`,
// `isCurrentSeason`, `isAbnormalSeason` and StatsUtil `calculateDailyStats`
// over `Session.currentSeasons*`).

import {
  calculateAbnormalSeasons,
  describeSeason,
  indexSeasons,
  maxSeasonId,
  withSeasonMeta,
  type SeasonData,
  type SeasonWithMeta,
} from "../../../core/domain/seasons";

export interface StatsSeasons {
  /** "2020 season 4 (44) (11.2020)"; charts show the month. */
  readonly name: (seasonId: number) => string;
  /** Days the season has lasted so far; NaN for unknown seasons. */
  readonly daysProgress: (seasonId: number) => number;
  readonly isCurrent: (seasonId: number) => boolean;
  /** Abnormally short, see {@link calculateAbnormalSeasons}. */
  readonly isAbnormal: (seasonId: number) => boolean;
}

/** Seasons of the region with the most seasons, like legacy. */
export function statsSeasons(
  seasons: readonly SeasonData[],
  nowMillis: number,
  monthDateFormat: Intl.DateTimeFormat,
): StatsSeasons {
  const byId = new Map<number, SeasonWithMeta>();
  // Without seasons (failed request), names are ids and nothing is filtered.
  const index =
    seasons.length === 0
      ? null
      : indexSeasons(
          seasons.map((season) =>
            withSeasonMeta(season, nowMillis, monthDateFormat),
          ),
        );
  for (const [id, regionSeasons] of index?.byId ?? []) {
    const season = regionSeasons[0];
    if (id != null && season !== undefined) byId.set(id, season);
  }
  const currentId = index === null ? undefined : maxSeasonId(index.byId);
  const abnormal = calculateAbnormalSeasons([...byId.values()]);
  return {
    name: (seasonId) => {
      const season = byId.get(seasonId);
      return season === undefined
        ? String(seasonId)
        : describeSeason(season, nowMillis, monthDateFormat);
    },
    daysProgress: (seasonId) => byId.get(seasonId)?.daysProgress ?? Number.NaN,
    isCurrent: (seasonId) => seasonId === currentId,
    isAbnormal: (seasonId) => abnormal.has(seasonId),
  };
}
