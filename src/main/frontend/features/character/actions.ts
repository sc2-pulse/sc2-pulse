import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import type { MyAccount } from "../../core/auth/myAccount";
import { characterPath } from "../../core/domain/character";
import { TEAM_FORMAT, type TeamFormat } from "../../core/domain/enums";
import {
  CHARACTER_RESOURCE,
  characterQuery,
  type LadderDistinctCharacter,
  type LadderTeamMember,
} from "../../core/queries/characters";
import { followAccount, unfollowAccount } from "../../core/queries/following";
import {
  CHARACTER_REPORTS_RESOURCE,
  voteOnEvidence,
  type LadderEvidenceVote,
  type LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import { withEvidenceVotes } from "../reports";

// The id and the tab segment of a character route, e.g. "/character/1/matches".
const CHARACTER_ROUTE = /^\/character\/([^/]+)(?:\/([^/]+))?$/;

export interface CharacterViewState {
  /** The MMR tab's team format (legacy `#mmr-queue-filter`, not stored). */
  readonly mmrQueue: TeamFormat;
  /** Increments when the shown character is opened again: it starts over. */
  readonly reopened: number;
}

/**
 * What the character view does besides showing its URL (`urlQuery`), and its
 * state that outlives it.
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
  /** The signed-in account follows the account. */
  readonly follow: (accountId: number) => Promise<void>;
  readonly unfollow: (accountId: number) => Promise<void>;
  /** A moderator's vote on an evidence. */
  readonly vote: (evidenceId: number, vote: boolean) => Promise<void>;
  /** Votes of an evidence changed elsewhere (the reports tab). */
  readonly updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  readonly changeMmrQueue: (queue: TeamFormat) => void;
}

export interface CharacterActionsOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  /** The signed-in account; reloaded after follow changes. */
  readonly account: MyAccount;
  /** A vote here changed the evidence's votes (other views show it too). */
  readonly onEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createCharacterActions({
  queryClient,
  client,
  account,
  onEvidenceVotes,
  runRequest,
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

  function updateEvidenceVotes(votes: readonly LadderEvidenceVote[]): void {
    queryClient.setQueriesData<readonly LadderPlayerCharacterReport[]>(
      { queryKey: [CHARACTER_REPORTS_RESOURCE] },
      (reports) =>
        reports === undefined ? undefined : withEvidenceVotes(reports, votes),
    );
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
    follow: async (accountId) => {
      await runRequest(async () => {
        await followAccount(client, accountId);
        await account.reload();
      });
    },
    unfollow: async (accountId) => {
      await runRequest(async () => {
        await unfollowAccount(client, accountId);
        await account.reload();
      });
    },
    vote: async (evidenceId, vote) => {
      await runRequest(async () => {
        const votes = await voteOnEvidence(client, evidenceId, vote);
        updateEvidenceVotes(votes);
        onEvidenceVotes(votes);
      });
    },
    updateEvidenceVotes,
    changeMmrQueue: (queue) => {
      store.setState({ mmrQueue: queue });
    },
  };
}
