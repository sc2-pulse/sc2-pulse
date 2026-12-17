// The legacy page around the versus view (`features/versus`): its history.
// REMOVE WHEN: Phase 6 (router takeover).

import "./legacyGlobals";
import { documentTitle } from "../core/browser/environment";
import { versusSearchParams, type VersusParams } from "../core/domain/versus";

/**
 * The history entry of a shown versus (legacy `VersusUtil.updateVersus`):
 * `?type=versus&m=1&<params>#versus`; none while legacy restores history.
 * The current search params leave out `m` like legacy history compares them.
 */
export function pushLegacyVersusHistory(params: VersusParams): void {
  const search = `type=versus&${versusSearchParams(params).toString()}`;
  if (!Session.isHistorical)
    HistoryUtil.pushState(
      {},
      documentTitle(),
      `?type=versus&m=1&${versusSearchParams(params).toString()}#versus`,
    );
  Session.currentSearchParams = search;
}
