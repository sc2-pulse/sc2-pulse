import type { ApiClient } from "../../core/api/client";
import {
  characterQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import type { QueryDefinition } from "../../core/queries/query";
import { parseCharacterParams } from "./model";

/**
 * The character of the view's URL; null if it doesn't exist.
 *
 * @param id the path's id
 * @throws InvalidUrlParamsError for an invalid id
 */
export function characterUrlQuery(
  client: ApiClient,
  id: string,
): QueryDefinition<LadderDistinctCharacter | null> {
  return characterQuery(
    client,
    parseCharacterParams(new URLSearchParams({ id })),
  );
}
