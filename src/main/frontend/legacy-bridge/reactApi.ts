// Legacy → React (plan §7.2): functions legacy code calls on
// `window.SC2PulseReact`. REMOVE WHEN: Phase 6 (router takeover).

import { setWindowProperty } from "../core/browser/environment";
import type { Clan } from "../core/queries/clans";
import type { LadderEvidenceVote } from "../core/queries/reports";
import type { LadderTeam } from "../core/queries/teams";

export interface SC2PulseReactApi {
  /** `HistoryUtil.restoreState` of `?type=online` URLs. */
  readonly showOnline: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=ladder` URLs (the ladder and stats). */
  readonly showLadder: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=following-ladder` URLs. */
  readonly showFollowingLadder: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=search` URLs. */
  readonly showCharacterSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=clan-search` URLs. */
  readonly showClanSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=team-search` URLs. */
  readonly showTeamSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=vod-search` URLs. */
  readonly showVodSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=team-mmr` URLs (team-history page). */
  readonly showTeamMmr: (search: URLSearchParams) => Promise<void>;
  /** `TeamUtil.generateTeamMmrTitle` (legacy title constructors). */
  readonly teamMmrTitle: () => string;
  /** `TeamUtil.generateTeamMmrDescription`. */
  readonly teamMmrDescription: () => string;
  /**
   * Legacy player links (`TeamUtil`, `MatchUtil`) and the reveal modal
   * (`fullReload: false`) open the character view.
   */
  readonly openCharacter: (
    characterId: number,
    options?: { readonly fullReload?: boolean },
  ) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=character` URLs. */
  readonly showCharacter: (search: URLSearchParams) => Promise<void>;
  /** `ElementUtil.generateCharacterTitle` without the tab title. */
  readonly characterTitle: () => string;
  /** `ElementUtil.generateCharacterDescription`. */
  readonly characterDescription: () => string;
  /**
   * `HistoryUtil.restoreState` of `?type=group` URLs and legacy group links
   * (`GroupUtil.onGroupLinkClick`: the link's parameters).
   */
  readonly showGroup: (search: URLSearchParams) => Promise<void>;
  /** `GroupUtil.generatePageTitle` without the tab title; null before a group. */
  readonly groupTitle: () => string | null;
  /** `HistoryUtil.restoreState` of `?type=versus` URLs. */
  readonly showVersus: (search: URLSearchParams) => Promise<void>;
  /** `VersusUtil.generateVersusTitle`. */
  readonly versusTitle: () => string;
  /** Votes of the legacy all-reports view (`CharacterUtil.onEvidenceVote`). */
  readonly updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  /**
   * Entity buffer toggles of legacy team and clan rows (`BufferUtil`). Legacy
   * passes its API objects; items without an id are ignored.
   */
  readonly toggleTeamBuffer: (team: LadderTeam) => void;
  readonly toggleClanBuffer: (clan: Clan) => void;
  readonly isTeamBuffered: (teamId: number) => boolean;
  readonly isClanBuffered: (clanId: number) => boolean;
  /** `CharacterUtil.updateReportAlternativeCharacterList`. */
  readonly bufferedTeams: () => readonly LadderTeam[];
}

/** Call before legacy startup (jQuery ready) restores the URL's state. */
export function exposeReactApi(api: SC2PulseReactApi): void {
  setWindowProperty("SC2PulseReact", api);
}
