import type { ApiClient } from "../../core/api/client";
import {
  characterSearchQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import type { QueryDefinition } from "../../core/queries/query";
import { normalizeSearchName, parseCharacterSearchParams } from "./model";

export const CHARACTER_SEARCH_PATH = "/search/players";

/**
 * The search of the route's URL; null for the bare route, which shows the
 * form only.
 *
 * @throws InvalidUrlParamsError
 */
export function characterSearchUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<readonly LadderDistinctCharacter[]> | null {
  return search.has("name")
    ? characterSearchQuery(
        client,
        normalizeSearchName(parseCharacterSearchParams(search)),
      )
    : null;
}
