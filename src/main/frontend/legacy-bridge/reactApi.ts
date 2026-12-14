// Legacy → React (plan §7.2): functions legacy code calls on
// `window.SC2PulseReact`. REMOVE WHEN: Phase 6 (router takeover).

import { setWindowProperty } from "../core/browser/environment";

export interface SC2PulseReactApi {
  /** `HistoryUtil.restoreState` of `?type=online` URLs. */
  readonly showOnline: (search: URLSearchParams) => Promise<void>;
  /** The ladder form's submit and `?type=ladder` restoration. */
  readonly showStats: (formParams: string) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=search` URLs. */
  readonly showCharacterSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=clan-search` URLs. */
  readonly showClanSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=team-search` URLs. */
  readonly showTeamSearch: (search: URLSearchParams) => Promise<void>;
  /** `HistoryUtil.restoreState` of `?type=team-mmr` URLs (team-history page). */
  readonly showTeamMmr: (search: URLSearchParams) => Promise<void>;
  /** `TeamUtil.generateTeamMmrTitle` (legacy title constructors). */
  readonly teamMmrTitle: () => string;
  /** `TeamUtil.generateTeamMmrDescription`. */
  readonly teamMmrDescription: () => string;
}

/** Call before legacy startup (jQuery ready) restores the URL's state. */
export function exposeReactApi(api: SC2PulseReactApi): void {
  setWindowProperty("SC2PulseReact", api);
}
