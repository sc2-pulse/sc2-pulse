// The legacy page around the group view (`features/group`): its history.
// REMOVE WHEN: Phase 6 (router takeover).

import "./legacyGlobals";
import { documentTitle } from "../core/browser/environment";
import { groupSearchParams, type GroupIds } from "../core/domain/group";

/**
 * The history entry of a shown group (legacy `GroupUtil.loadAndShowGroup`):
 * `?type=group&m=1&<ids>#group-group`; none while legacy restores history.
 * The current search params leave out `m` like legacy history compares them.
 */
export function pushLegacyGroupHistory(ids: GroupIds): void {
  const search = `type=group&${groupSearchParams(ids).toString()}`;
  if (!Session.isHistorical)
    HistoryUtil.pushState(
      {},
      documentTitle(),
      `?type=group&m=1&${groupSearchParams(ids).toString()}#group-group`,
    );
  Session.currentSearchParams = search;
}
