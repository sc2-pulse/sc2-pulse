import { z } from "zod";
import { parseUrlParams } from "../../core/domain/urlParams";
import type { LadderDistinctCharacter } from "../../core/queries/characters";

type SearchStats = LadderDistinctCharacter["currentStats"];

/**
 * The query the search sends: trimmed, and an unclosed clan tag ("[tag") is
 * closed like legacy `CharacterUtil.autoCompleteIfClanSearch`.
 */
export function normalizeSearchName(name: string): string {
  const trimmed = name.trim();
  return trimmed.startsWith("[") && !trimmed.endsWith("]")
    ? `${trimmed}]`
    : trimmed;
}

/** The route's parameters of a search. */
export function characterSearchParams(name: string): URLSearchParams {
  return new URLSearchParams([["name", name]]);
}

const SEARCH_URL_SCHEMA = z.object({
  name: z.string().refine((name) => name.trim() !== ""),
});

/**
 * The searched name of a `?type=search` URL.
 *
 * @throws InvalidUrlParamsError
 */
export function parseCharacterSearchParams(search: URLSearchParams): string {
  return parseUrlParams(SEARCH_URL_SCHEMA, search).name;
}

/** The player search route's parameter names. */
export const CHARACTER_SEARCH_URL_PARAMS: readonly string[] = Object.keys(
  SEARCH_URL_SCHEMA.shape,
);

/**
 * The player search route's URL in canonical form: the searched name; empty
 * for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalCharacterSearch(
  search: URLSearchParams,
): URLSearchParams {
  return search.has("name")
    ? characterSearchParams(
        normalizeSearchName(parseCharacterSearchParams(search)),
      )
    : new URLSearchParams();
}

/** Characters without current season stats show the previous season's. */
export interface ShownSearchStats {
  readonly stats: SearchStats;
  readonly current: boolean;
}

export function shownSearchStats(
  character: LadderDistinctCharacter,
  includePrevious: boolean,
): ShownSearchStats {
  // Legacy semantics: a 0 rating means no current stats.
  const current = Boolean(character.currentStats.rating);
  return {
    stats:
      includePrevious && !current
        ? character.previousStats
        : character.currentStats,
    current,
  };
}

/**
 * Server order when previous stats are included; otherwise by current
 * rating, then best rating, descending (missing values count as 0).
 */
export function orderSearchCharacters(
  characters: readonly LadderDistinctCharacter[],
  includePrevious: boolean,
): readonly LadderDistinctCharacter[] {
  if (includePrevious) return characters;
  return characters.toSorted(
    (a, b) =>
      (b.currentStats.rating ?? 0) - (a.currentStats.rating ?? 0) ||
      (b.ratingMax ?? 0) - (a.ratingMax ?? 0),
  );
}
