// Legacy team and clan rows render their entity buffer toggles themselves
// (`BufferUtil`) and follow the React buffer through this event, which works
// whatever runs first, legacy startup or the deferred module. REMOVE WHEN:
// Phase 6 (the last legacy team and clan tables).

import { dispatchWindowEvent } from "../core/browser/environment";

/** `BufferUtil.enhance` listens to it. */
const BUFFER_CHANGE_EVENT = "sc2pulse:bufferchange";

export function notifyLegacyBufferChange(): void {
  dispatchWindowEvent(BUFFER_CHANGE_EVENT);
}
