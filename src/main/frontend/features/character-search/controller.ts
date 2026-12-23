import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import {
  characterSearchQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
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

export interface CharacterSearchState {
  readonly shown: CharacterSearchResult | null;
}

/** The shown search, from the route's URL or the form. */
export interface CharacterSearchController extends ReadonlyStore<CharacterSearchState> {
  /**
   * The route's URL: searches its name, unless it's the shown search or the
   * URL has none (the bare route shows the form only). Invalid parameters
   * and failures are shown as an error, without a result.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The submitted form fields: searches, then records the URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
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
  const store = createStore<CharacterSearchState>(() => ({ shown: null }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

  // Searches and shows the result; false if it was superseded.
  async function load(name: string): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every search refetches, like legacy.
    const characters = await ifCurrent(
      queryClient.query(characterSearchQuery(client, name)),
      () => current === loads,
    );
    if (characters === undefined) return false;
    store.setState({ shown: { name, characters } });
    return true;
  }

  const parseName = (params: URLSearchParams) =>
    normalizeSearchName(parseCharacterSearchParams(params));

  return {
    showUrl: async (search) => {
      if (!search.has("name")) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const name = parseName(search);
        if (name !== store.getState().shown?.name) await load(name);
      });
      const current = loads;
      // A failed URL shows no result, not the previous one's.
      if (!(await request) && current === loads)
        store.setState({ shown: null });
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const name = parseName(fields);
        if (await load(name))
          recordUrl(CHARACTER_SEARCH_PATH, characterSearchParams(name));
      });
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
