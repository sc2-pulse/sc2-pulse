// Ladder searches of the current season: it changes, so no link remembers it.

import { currentSeasonId } from "../../core/domain/seasons";
import type { Season } from "../../core/queries/seasons";
import type { LadderFilter } from "../../core/queries/stats";
import {
  defaultLadderFilter,
  ladderFilterOfUrl,
  ladderFilterUrlParams,
} from "./filter";
import { ladderParamsOfUrl, ladderUrlParams } from "./model";

/**
 * The search the bare routes with a ladder filter open: the form's defaults.
 *
 * @param seasons undefined if they aren't loaded
 * @returns null without a season
 */
export function defaultLadderSearch(
  seasons: readonly Season[] | undefined,
): URLSearchParams | null {
  const season = currentSeasonId(seasons ?? []);
  return season === null
    ? null
    : ladderFilterUrlParams(defaultLadderFilter(season));
}

/**
 * What the tab remembers of a ladder page's URL: its filter in the current
 * season, and the page if it's one of that season. None for the bare route, an
 * invalid URL or an unknown season: the bare route opens the default search.
 */
export function rememberedLadderSearch(
  search: URLSearchParams,
  seasons: readonly Season[] | undefined,
): URLSearchParams {
  return remembered(seasons, (season) => {
    const params = ladderParamsOfUrl(search);
    if (params === null) return null;
    return ladderUrlParams(
      params.filter.season === season
        ? params
        : { ...params, filter: { ...params.filter, season }, cursor: {} },
    );
  });
}

/** {@link rememberedLadderSearch} of a URL with the filter only. */
export function rememberedLadderFilterSearch(
  search: URLSearchParams,
  seasons: readonly Season[] | undefined,
): URLSearchParams {
  return remembered(seasons, (season) => {
    const filter: LadderFilter | null = ladderFilterOfUrl(search);
    return filter === null
      ? null
      : ladderFilterUrlParams({ ...filter, season });
  });
}

function remembered(
  seasons: readonly Season[] | undefined,
  searchOf: (season: number) => URLSearchParams | null,
): URLSearchParams {
  const season = currentSeasonId(seasons ?? []);
  try {
    return (season === null ? null : searchOf(season)) ?? new URLSearchParams();
  } catch {
    return new URLSearchParams();
  }
}
