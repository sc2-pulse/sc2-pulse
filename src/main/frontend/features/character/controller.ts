import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { activeTabLinkId } from "../../core/browser/environment";
import {
  LOADING_STATUS,
  TEAM_FORMAT,
  type LoadingStatus,
  type TeamFormat,
} from "../../core/domain/enums";
import type { LadderPatch } from "../../core/domain/patches";
import { indexSeasons } from "../../core/domain/seasons";
import {
  characterQuery,
  linkedCharactersQuery,
  type LadderDistinctCharacter,
} from "../../core/queries/characters";
import {
  fetchFollowings,
  followAccount,
  unfollowAccount,
} from "../../core/queries/following";
import {
  characterReportsQuery,
  voteOnEvidence,
  type LadderEvidenceVote,
  type LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import { seasonsQuery } from "../../core/queries/seasons";
import { mmrHistorySettings } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import {
  hideLegacyModal,
  isLegacyFollowedAccount,
  isLegacySignedIn,
  pushLegacyCharacterHistory,
  removeLegacyFollowingCharacters,
  setLegacyCharacter,
  setLegacyFollowings,
  showLegacyModal,
  updateLegacyEvidenceVotes,
} from "../../legacy-bridge/legacyCharacter";
import {
  reportLegacyError,
  runLegacyRequest,
  showLegacyError,
} from "../../legacy-bridge/legacyRequests";
import {
  createMmrHistoryController,
  type MmrHistoryController,
} from "../mmr-history";
import {
  CHARACTER_TABS_ID,
  characterDescription,
  characterMmrQueueData,
  characterPageTitle,
  characterTitle,
  parseCharacterParams,
  withEvidenceVotes,
} from "./model";

/** The legacy modal of the view (`fragments/app.html`). */
export const CHARACTER_MODAL_ID = "player-info";
// Legacy `showCharacterInfo` kept these open: they open characters themselves.
const KEPT_MODAL_IDS = ["versus-modal", CHARACTER_MODAL_ID, "error-generation"];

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
  /** Whether the signed-in account follows the character; null if unknown. */
  readonly followed: boolean | null;
  /** The MMR tab's team format (legacy `#mmr-queue-filter`, not stored). */
  readonly mmrQueue: TeamFormat;
}

const NO_REPORTS: CharacterReports = Object.freeze({
  status: LOADING_STATUS.NONE,
  reports: [],
});

/**
 * The character view (legacy `CharacterUtil`) in the legacy modal
 * `#player-info`: opened by player links (`SC2PulseReact.openCharacter`) and
 * `?type=character&id=` links (`showUrl`). Failed opens show the legacy error
 * dialog and keep the shown character.
 */
export interface CharacterController {
  /** Never rejects. `fullReload: false` keeps other modals and the URL. */
  readonly open: (
    characterId: number,
    options?: { readonly fullReload?: boolean },
  ) => Promise<void>;
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getState: () => CharacterState;
  readonly subscribe: (listener: () => void) => () => void;
  readonly toggleReports: () => void;
  readonly follow: () => Promise<void>;
  readonly unfollow: () => Promise<void>;
  /** A moderator's vote on an evidence. */
  readonly vote: (evidenceId: number, vote: boolean) => Promise<void>;
  /** Votes of an evidence changed elsewhere (the legacy all-reports view). */
  readonly updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  readonly changeMmrQueue: (queue: TeamFormat) => void;
  readonly mmrHistory: MmrHistoryController;
  /** Legacy `generateCharacterTitle` without the tab title. */
  readonly title: () => string;
  /** Legacy `generateCharacterDescription`. */
  readonly description: () => string;
}

export interface CharacterControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly settings: SettingsStore;
  readonly applicationVersion: string;
  readonly now: () => number;
  /** Game patches (a `PatchCache`) for the MMR chart marks. */
  readonly loadPatches: () => Promise<readonly LadderPatch[]>;
}

export function createCharacterController({
  queryClient,
  client,
  settings,
  applicationVersion,
  now,
  loadPatches,
}: CharacterControllerOptions): CharacterController {
  let state: CharacterState = {
    shown: null,
    reports: NO_REPORTS,
    reportsExpanded: false,
    followed: null,
    mmrQueue: TEAM_FORMAT._1V1,
  };
  let opens = 0;
  const listeners = new Set<() => void>();

  function update(changes: Partial<CharacterState>): void {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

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
      reportLegacyError(error);
      throw error;
    },
    reportError: reportLegacyError,
    loadPatches,
    showError: showLegacyError,
  });

  // Legacy `updateCharacterReports`: reports of the linked characters. Failures
  // only mark the section (legacy `Session.load`); the query client reports them.
  async function loadReports(shown: CharacterShown): Promise<void> {
    const current = () => state.shown?.openId === shown.openId;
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
        update({ reports: { status: LOADING_STATUS.COMPLETE, reports } });
    } catch {
      if (current())
        update({ reports: { status: LOADING_STATUS.ERROR, reports: [] } });
    }
  }

  async function open(
    characterId: number,
    { fullReload = true }: { readonly fullReload?: boolean } = {},
  ): Promise<void> {
    const openId = ++opens;
    await runLegacyRequest(async () => {
      const [, character] = await Promise.all([
        fullReload ? hideLegacyModal(KEPT_MODAL_IDS) : Promise.resolve(),
        queryClient.query({
          ...characterQuery(client, characterId),
          staleTime: 0,
        }),
      ]);
      if (character === null) throw new Error("Character not found");
      if (openId !== opens) return;
      setLegacyCharacter(character);
      const accountId = character.members.account.id;
      const shown = { character, openId, loadedAt: now() };
      update({
        shown,
        reports: { status: LOADING_STATUS.IN_PROGRESS, reports: [] },
        reportsExpanded: false,
        followed:
          isLegacySignedIn() && accountId != null
            ? isLegacyFollowedAccount(accountId)
            : null,
      });
      void loadReports(shown);
    });
    // Failed or superseded.
    if (state.shown?.openId !== openId) return;
    const tabLinkId = activeTabLinkId(CHARACTER_TABS_ID);
    if (fullReload)
      pushLegacyCharacterHistory(
        characterId,
        tabLinkId === null ? "" : `#${tabLinkId}`,
      );
    await showLegacyModal(CHARACTER_MODAL_ID);
  }

  function shownAccountId(): number | null {
    return state.shown?.character.members.account.id ?? null;
  }

  async function reloadFollowings(): Promise<void> {
    setLegacyFollowings(await fetchFollowings(client));
  }

  return {
    open,
    showUrl: async (search) => {
      let characterId: number;
      try {
        characterId = parseCharacterParams(search);
      } catch (error) {
        await runLegacyRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      await open(characterId);
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    toggleReports: () => {
      update({ reportsExpanded: !state.reportsExpanded });
    },
    follow: () =>
      runLegacyRequest(async () => {
        const accountId = shownAccountId();
        if (accountId === null) return;
        await followAccount(client, accountId);
        update({ followed: true });
        await reloadFollowings();
      }),
    unfollow: () =>
      runLegacyRequest(async () => {
        const accountId = shownAccountId();
        if (accountId === null) return;
        await unfollowAccount(client, accountId);
        update({ followed: false });
        removeLegacyFollowingCharacters(accountId);
        await reloadFollowings();
      }),
    vote: (evidenceId, vote) =>
      runLegacyRequest(async () => {
        const votes = await voteOnEvidence(client, evidenceId, vote);
        update({
          reports: {
            ...state.reports,
            reports: withEvidenceVotes(state.reports.reports, votes),
          },
        });
        updateLegacyEvidenceVotes(votes);
      }),
    updateEvidenceVotes: (votes) => {
      update({
        reports: {
          ...state.reports,
          reports: withEvidenceVotes(state.reports.reports, votes),
        },
      });
    },
    changeMmrQueue: (queue) => {
      update({ mmrQueue: queue });
      const member = state.shown?.character.members;
      if (member !== undefined)
        void mmrHistory.changeQueue(characterMmrQueueData(member, queue));
    },
    mmrHistory,
    title: () =>
      state.shown === null
        ? ""
        : characterPageTitle(characterTitle(state.shown.character.members)),
    description: () =>
      state.shown === null
        ? ""
        : characterDescription(state.shown.character.members),
  };
}
