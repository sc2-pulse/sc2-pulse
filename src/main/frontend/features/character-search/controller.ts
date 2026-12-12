import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import {
  characterSearchQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import {
  characterSearchParams,
  normalizeSearchName,
  parseCharacterSearchParams,
} from "./model";

export interface CharacterSearchResult {
  /** The normalized name that was searched. */
  readonly name: string;
  readonly characters: readonly LadderDistinctCharacter[];
}

/**
 * The shown search. Shared by the form and legacy history restoration
 * (`SC2PulseReact.showCharacterSearch`); the URL is written through legacy
 * history until the router takeover (plan §7.3).
 */
export interface CharacterSearchController {
  /**
   * Searches the name of the submitted form fields or a `?type=search` link
   * (the same parameters), then shows the result; the overlay and errors,
   * invalid parameters included, are legacy's.
   */
  readonly showParams: (params: URLSearchParams) => Promise<void>;
  readonly getShown: () => CharacterSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createCharacterSearchController(
  queryClient: QueryClient,
  client: ApiClient,
): CharacterSearchController {
  let shown: CharacterSearchResult | null = null;
  const listeners = new Set<() => void>();

  // Invalid params throw inside the request: legacy shows the error.
  function showParams(params: URLSearchParams): Promise<void> {
    return runLegacyRequest(
      async () => {
        const name = normalizeSearchName(parseCharacterSearchParams(params));
        // staleTime 0: every search refetches, like legacy.
        const characters = await queryClient.query(
          characterSearchQuery(client, name),
        );
        shown = { name, characters };
        for (const listener of listeners) listener();
        return name;
      },
      (name) => ({ search: characterSearchParams(name), hash: "#search" }),
    );
  }

  return {
    showParams,
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
