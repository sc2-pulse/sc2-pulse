// The legacy versus view (`VersusUtil`), opened by the entity buffer.
// REMOVE WHEN: Phase 6 (`versus` feature).

import "./legacyGlobals";

/**
 * Legacy `VersusUtil.onVersusLinkClick`: loads and shows the versus modal of
 * `team1`/`clan1`, `team2`/`clan2` and `matchType` params; legacy shows the
 * overlay and the error dialog.
 */
export function openLegacyVersus(params: URLSearchParams): void {
  void VersusUtil.updateFromParams(params);
}
