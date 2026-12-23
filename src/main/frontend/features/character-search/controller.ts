import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import {
  characterSearchQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import {
  characterSearchParams,
  normalizeSearchName,
  parseCharacterSearchParams,
} from "./model";

/** The player search's route (plan §11.1). */
export const CHARACTER_SEARCH_PATH = "/search/players";

export interface CharacterSearchResult {
  /** The normalized name that was searched. */
  readonly name: string;
  readonly characters: readonly LadderDistinctCharacter[];
}

/** The shown search, from the route's URL or the form. */
export interface CharacterSearchController {
  /**
   * The route's URL: searches its name, unless it's the shown search or the
   * URL has none (the bare route shows the form only). Invalid parameters
   * are shown as an error, the shown result stays.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The submitted form fields: searches, then records the URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => CharacterSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface CharacterSearchControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createCharacterSearchController({
  queryClient,
  client,
  runRequest,
  navigation,
}: CharacterSearchControllerOptions): CharacterSearchController {
  let shown: CharacterSearchResult | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();

  // Searches and shows the result; false if it was superseded.
  async function load(name: string): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every search refetches, like legacy.
    const characters = await queryClient.query(
      characterSearchQuery(client, name),
    );
    if (current !== loads) return false;
    shown = { name, characters };
    for (const listener of listeners) listener();
    return true;
  }

  const parseName = (params: URLSearchParams) =>
    normalizeSearchName(parseCharacterSearchParams(params));

  return {
    showUrl: async (search) => {
      if (!search.has("name")) return;
      await runRequest(async () => {
        const name = parseName(search);
        // Drops an older load that would replace the shown search.
        if (name === shown?.name) loads++;
        else await load(name);
      });
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const name = parseName(fields);
        if (await load(name))
          recordUrl(CHARACTER_SEARCH_PATH, characterSearchParams(name));
      });
    },
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
