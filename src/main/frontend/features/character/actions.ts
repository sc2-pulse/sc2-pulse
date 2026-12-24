import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { characterPath } from "../../core/domain/character";
import { TEAM_FORMAT, type TeamFormat } from "../../core/domain/enums";
import {
  CHARACTER_RESOURCE,
  characterQuery,
  type LadderDistinctCharacter,
  type LadderTeamMember,
} from "../../core/queries/characters";
import type { AppNavigation } from "../../core/services/navigation";
import type { ReadonlyStore } from "../../core/services/store";

// The id and the tab segment of a character route, e.g. "/character/1/matches".
const CHARACTER_ROUTE = /^\/character\/([^/]+)(?:\/([^/]+))?$/;

export interface CharacterViewState {
  /** The MMR tab's team format (legacy `#mmr-queue-filter`, not stored). */
  readonly mmrQueue: TeamFormat;
  /** Increments when the shown character is opened again: it starts over. */
  readonly reopened: number;
}

/**
 * Opens the character view, which shows its URL (`urlQuery`), and its state
 * that outlives it.
 */
export interface CharacterActions extends ReadonlyStore<CharacterViewState> {
  /**
   * Shows the character's route: the given tab segment, else the shown
   * character tab (legacy kept the active tab). The shown character is loaded
   * again.
   */
  readonly open: (characterId: number, tab?: string) => void;
  /** The URL's character, null if there's none or it isn't loaded. */
  readonly shownCharacter: () => LadderTeamMember | null;
  readonly changeMmrQueue: (queue: TeamFormat) => void;
}

export interface CharacterActionsOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly navigation: AppNavigation;
}

export function createCharacterActions({
  queryClient,
  client,
  navigation,
}: CharacterActionsOptions): CharacterActions {
  const store = createStore<CharacterViewState>(() => ({
    mmrQueue: TEAM_FORMAT._1V1,
    reopened: 0,
  }));

  function shownRoute(): { id: number; tab: string | undefined } | null {
    const match = CHARACTER_ROUTE.exec(navigation.currentPath());
    return match === null ? null : { id: Number(match[1]), tab: match[2] };
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    open: (characterId, tab) => {
      const shown = shownRoute();
      if (shown?.id === characterId) {
        // Empty until the route loaded it: it can have changed (a reveal).
        void queryClient.resetQueries({
          queryKey: [CHARACTER_RESOURCE, characterId],
        });
        store.setState({ reopened: store.getState().reopened + 1 });
      }
      navigation.show(characterPath(characterId, tab ?? shown?.tab));
    },
    shownCharacter: () => {
      const shown = shownRoute();
      if (shown === null) return null;
      const { queryKey } = characterQuery(client, shown.id);
      const character =
        queryClient.getQueryData<LadderDistinctCharacter | null>(queryKey);
      return character?.members ?? null;
    },
    changeMmrQueue: (queue) => {
      store.setState({ mmrQueue: queue });
    },
  };
}
