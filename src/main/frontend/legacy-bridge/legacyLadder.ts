// The legacy page parts around the React ladder. REMOVE WHEN: Phase 6 (router
// takeover: titles and tabs move to React).

import "./legacyGlobals";
import type { LadderFilter } from "../core/queries/stats";

/**
 * The shown ladder's filter, which legacy titles and descriptions of the
 * stats section's tabs read (`ElementUtil.generateLadderTitle`).
 */
export function setLegacyLadderState(filter: LadderFilter): void {
  Session.currentSeason = filter.season;
  Session.currentTeamFormat = EnumUtil.enumOfFullName(
    filter.queue,
    TEAM_FORMAT,
  );
  Session.currentTeamType = EnumUtil.enumOfName(filter.teamType, TEAM_TYPE);
}

/**
 * Shows the stats section's tabs (`#generated-info-all`, an ancestor of
 * `element`), hidden until the first ladder page, like legacy.
 */
export function revealLegacyLadderResults(element: Element): void {
  element.closest("#generated-info-all")?.classList.remove("d-none");
}
