// Legacy → React (plan §7.2): functions legacy code calls on
// `window.SC2PulseReact`. REMOVE WHEN: Phase 6 (router takeover).

import { setWindowProperty } from "../core/browser/environment";
import type { Clan } from "../core/queries/clans";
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
