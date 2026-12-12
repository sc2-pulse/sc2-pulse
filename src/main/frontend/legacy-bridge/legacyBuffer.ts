// The legacy team/clan compare buffer (`BufferUtil`): React rows add and
// remove their items, legacy renders the buffer. REMOVE WHEN: Phase 4
// (`buffer` feature).

import "./legacyGlobals";
import { subscribeWindowEvent } from "../core/browser/environment";
import type { Clan } from "../core/queries/clans";
import type { LadderTeam } from "../core/queries/teams";

/** Legacy `Buffer.update` dispatches it after every change. */
const BUFFER_CHANGE_EVENT = "sc2pulse:bufferchange";

export function subscribeLegacyBuffer(listener: () => void): () => void {
  return subscribeWindowEvent(BUFFER_CHANGE_EVENT, listener);
}

/** False without the legacy page (server rendering). */
export function isClanInLegacyBuffer(clanId: number): boolean {
  if (typeof BufferUtil === "undefined") return false;
  return BufferUtil.clanBuffer.buffer.has(clanId);
}

/** Adds the clan to the buffer or removes it. */
export function toggleLegacyClanBuffer(clan: Clan): void {
  // A copy: legacy writes the compare group (`bufferGroup`) into the item.
  BufferUtil.toggleClan({ ...clan });
}

/** False without the legacy page (server rendering). */
export function isTeamInLegacyBuffer(teamId: number): boolean {
  if (typeof BufferUtil === "undefined") return false;
  return BufferUtil.teamBuffer.buffer.has(teamId);
}

/** Adds the team to the buffer or removes it. */
export function toggleLegacyTeamBuffer(team: LadderTeam): void {
  // A copy: legacy writes the compare group (`bufferGroup`) into the item.
  BufferUtil.toggleTeam({ ...team });
}
