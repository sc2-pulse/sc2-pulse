import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import type { MyAccount } from "../../core/auth/myAccount";
import {
  LOADING_STATUS,
  TEAM_FORMAT,
  type LoadingStatus,
  type TeamFormat,
} from "../../core/domain/enums";
import { characterPath } from "../../core/domain/character";
import { viewHead, type PageHead } from "../../core/domain/pageHead";
import type { LadderPatch } from "../../core/domain/patches";
import { indexSeasons } from "../../core/domain/seasons";
import {
  characterQuery,
  linkedCharactersQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import { followAccount, unfollowAccount } from "../../core/queries/following";
import {
  characterReportsQuery,
  voteOnEvidence,
  type LadderEvidenceVote,
  type LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import { seasonsQuery } from "../../core/queries/seasons";
import { seededStaleTime } from "../../core/queries/seeds";
import { mmrHistorySettings } from "../../core/settings/keys";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import type { SettingsStore } from "../../core/settings/settingsStore";
import {
  createMmrHistoryController,
  type MmrHistoryController,
} from "../mmr-history";
import { withEvidenceVotes } from "../reports";
import {
  characterHead,
  characterMmrQueueData,
  parseCharacterParams,
} from "./model";

/** The view's overlay id (legacy modal `#player-info`). */
export const CHARACTER_MODAL_ID = "player-info";

// The tab segment of a character route, e.g. "matches" of "/character/1/matches".
const CHARACTER_TAB_PATH = /^\/character\/[^/]+\/([^/]+)$/;

/** The character's MMR history settings (legacy `mmr-*` inputs). */
export const CHARACTER_MMR_HISTORY = mmrHistorySettings("mmr");

export interface CharacterShown {
  readonly character: LadderDistinctCharacter;
  /** Increments with every open; the tabs start over, like legacy. */
  readonly openId: number;
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

export interface CharacterReports {
  readonly status: LoadingStatus;
  /** Reports of the character's linked characters. */
  readonly reports: readonly LadderPlayerCharacterReport[];
}

export interface CharacterState {
  readonly shown: CharacterShown | null;
  readonly reports: CharacterReports;
  /** The reports section, toggled by the title's report flag. */
  readonly reportsExpanded: boolean;
  /** The MMR tab's team format (legacy `#mmr-queue-filter`, not stored). */
  readonly mmrQueue: TeamFormat;
  /**
   * The id of the last loaded character if it doesn't exist (plan §11.4 D3:
   * the not-found view, like the server's 404); null otherwise.
   */
  readonly missingId: number | null;
}

/** A load's outcome: the character is shown, or it doesn't exist. */
type LoadResult = "shown" | "missing";

const NO_REPORTS: CharacterReports = Object.freeze({
  status: LOADING_STATUS.NONE,
  reports: [],
});

/**
 * The character view (legacy `CharacterUtil`), the overlay route
 * `/character/{id}[/{tab}]`: opened by player links (`open`) and its route
 * (`showUrl`). Failed opens show the error dialog and keep the shown
 * character and URL; a failed route shows no character, the URL isn't the
 * previous one's. A missing character shows its route with the not-found
 * view.
 */
export interface CharacterController extends ReadonlyStore<CharacterState> {
  /**
   * Loads the character, then shows its route: the given tab segment, else
   * the shown character tab (legacy kept the active tab). Never rejects.
   */
  readonly open: (characterId: number, tab?: string) => Promise<void>;
  /**
   * The route's id (`id` parameter): loads it unless it's the shown
   * character. An invalid id is shown as an error.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly toggleReports: () => void;
  /** The signed-in account follows the shown character's account. */
  readonly follow: () => Promise<void>;
  readonly unfollow: () => Promise<void>;
  /** A moderator's vote on an evidence. */
  readonly vote: (evidenceId: number, vote: boolean) => Promise<void>;
  /** Votes of an evidence changed elsewhere (the reports tab). */
  readonly updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  readonly changeMmrQueue: (queue: TeamFormat) => void;
  readonly mmrHistory: MmrHistoryController;
  /**
   * The page's title (legacy `generateCharacterTitle`) and description of
   * the character, the not-found texts if it's missing; null until it's
   * loaded.
   *
   * @param tabTitle the shown tab's title
   */
  readonly head: (characterId: number, tabTitle: string) => PageHead | null;
  /** The character was loaded and doesn't exist (plan §11.4 D3). */
  readonly isMissing: (characterId: number) => boolean;
}

export interface CharacterControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  /** The signed-in account; reloaded after follow changes. */
  readonly account: MyAccount;
  readonly settings: SettingsStore;
  readonly applicationVersion: string;
  readonly now: () => number;
  /** Game patches (a `PatchCache`) for the MMR chart marks. */
  readonly loadPatches: () => Promise<readonly LadderPatch[]>;
  /** A vote here changed the evidence's votes (other views show it too). */
  readonly onEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
  /** Failures with a place on the page (a section's ×); marks the page. */
  readonly reportError: (error: unknown) => void;
  /** Failures outside a request, shown in the error dialog. */
  readonly showError: (error: unknown) => void;
}

export function createCharacterController({
  queryClient,
  client,
  account,
  settings,
  applicationVersion,
  now,
  loadPatches,
  onEvidenceVotes,
  runRequest,
  navigation,
  reportError,
  showError,
}: CharacterControllerOptions): CharacterController {
  const store = createStore<CharacterState>(() => ({
    shown: null,
    reports: NO_REPORTS,
    reportsExpanded: false,
    mmrQueue: TEAM_FORMAT._1V1,
    missingId: null,
  }));
  // Loads started; a result of an older one is dropped.
  let opens = 0;

  const mmrHistory = createMmrHistoryController({
    queryClient,
    client,
    settings,
    keys: CHARACTER_MMR_HISTORY,
    now,
    currentSeason: async () => {
      const seasons = await queryClient.query({
        ...seasonsQuery(client, applicationVersion),
        staleTime: Infinity,
      });
      const season = indexSeasons(seasons).seasons[0]?.pulseSeasonId;
      if (season != null) return season;
      const error = new Error("No current season");
      reportError(error);
      throw error;
    },
    reportError,
    loadPatches,
    showError,
  });

  // Legacy `updateCharacterReports`: reports of the linked characters. Failures
  // only mark the section (legacy `Session.load`); the query client reports them.
  async function loadReports(shown: CharacterShown): Promise<void> {
    const current = () => store.getState().shown?.openId === shown.openId;
    try {
      const linked = await queryClient.query({
        ...linkedCharactersQuery(client, shown.character.members),
        staleTime: 0,
      });
      const ids = linked.flatMap((character) =>
        character.members.character.id == null
          ? []
          : [character.members.character.id],
      );
      const reports = await queryClient.query({
        ...characterReportsQuery(client, ids),
        staleTime: 0,
      });
      if (current())
        store.setState({
          reports: { status: LOADING_STATUS.COMPLETE, reports },
        });
    } catch {
      if (current())
        store.setState({
          reports: { status: LOADING_STATUS.ERROR, reports: [] },
        });
    }
  }

  // Loads and shows the character; null if it failed or was superseded.
  async function load(characterId: number): Promise<LoadResult | null> {
    const openId = ++opens;
    let result: LoadResult | null = null;
    await runRequest(async () => {
      const query = characterQuery(client, characterId);
      const character = await ifCurrent(
        queryClient.query({
          ...query,
          staleTime: seededStaleTime(queryClient, query.queryKey),
        }),
        () => openId === opens,
      );
      if (character === undefined) return;
      if (character === null) {
        store.setState({ missingId: characterId });
        result = "missing";
        return;
      }
      const shown = { character, openId, loadedAt: now() };
      store.setState({
        shown,
        missingId: null,
        reports: { status: LOADING_STATUS.IN_PROGRESS, reports: [] },
        reportsExpanded: false,
      });
      result = "shown";
      void loadReports(shown);
    });
    return result;
  }

  // The route's character failed to load: the shown one isn't the URL's, the
  // view's actions (report, follow) must not apply to it.
  function clearShown(): void {
    mmrHistory.reset();
    store.setState({
      shown: null,
      reports: NO_REPORTS,
      reportsExpanded: false,
    });
  }

  function shownAccountId(): number | null {
    return store.getState().shown?.character.members.account.id ?? null;
  }

  function shownCharacterId(): number | null {
    return store.getState().shown?.character.members.character.id ?? null;
  }

  return {
    open: async (characterId, tab) => {
      const recordUrl = navigation.prepareShow();
      if ((await load(characterId)) === null) return;
      const shownTab =
        CHARACTER_TAB_PATH.exec(navigation.currentPath())?.[1] ?? undefined;
      recordUrl(
        characterPath(characterId, tab ?? shownTab),
        new URLSearchParams(),
      );
    },
    showUrl: async (search) => {
      let characterId: number;
      try {
        characterId = parseCharacterParams(search);
      } catch (error) {
        opens++;
        clearShown();
        await runRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      if (
        characterId === shownCharacterId() ||
        characterId === store.getState().missingId
      ) {
        // Drops an older load that would replace the shown character.
        opens++;
        return;
      }
      const loading = load(characterId);
      const openId = opens;
      if ((await loading) === null && openId === opens) clearShown();
    },
    getState: store.getState,
    subscribe: store.subscribe,
    toggleReports: () => {
      store.setState({ reportsExpanded: !store.getState().reportsExpanded });
    },
    follow: async () => {
      await runRequest(async () => {
        const accountId = shownAccountId();
        if (accountId === null) return;
        await followAccount(client, accountId);
        await account.reload();
      });
    },
    unfollow: async () => {
      await runRequest(async () => {
        const accountId = shownAccountId();
        if (accountId === null) return;
        await unfollowAccount(client, accountId);
        await account.reload();
      });
    },
    vote: async (evidenceId, vote) => {
      await runRequest(async () => {
        const votes = await voteOnEvidence(client, evidenceId, vote);
        store.setState({
          reports: {
            ...store.getState().reports,
            reports: withEvidenceVotes(store.getState().reports.reports, votes),
          },
        });
        onEvidenceVotes(votes);
      });
    },
    updateEvidenceVotes: (votes) => {
      store.setState({
        reports: {
          ...store.getState().reports,
          reports: withEvidenceVotes(store.getState().reports.reports, votes),
        },
      });
    },
    changeMmrQueue: (queue) => {
      store.setState({ mmrQueue: queue });
      const member = store.getState().shown?.character.members;
      if (member !== undefined)
        void mmrHistory.changeQueue(characterMmrQueueData(member, queue));
    },
    mmrHistory,
    isMissing: (characterId) => store.getState().missingId === characterId,
    head: (characterId, tabTitle) => {
      const { shown, missingId } = store.getState();
      if (missingId === characterId) return viewHead("not-found");
      return shown !== null && shownCharacterId() === characterId
        ? characterHead(shown.character.members, tabTitle)
        : null;
    },
  };
}
