// The signed-in account for legacy code that still reads `Session`: the
// followed highlight of `TeamUtil.createPlayerLink`, the re-auth dialog.
// React owns the data (`core/auth/myAccount`). REMOVE WHEN: Phase 6 (router
// takeover).

import "./legacyGlobals";
import type { CommonPersonalData } from "../core/queries/personal";

/** Legacy `PersonalUtil.getMyAccount` → `Session.current*`. */
export function setLegacyAccount(data: CommonPersonalData | null): void {
  Session.currentAccount = data?.account ?? null;
  Session.currentFollowing = data?.accountFollowings ?? null;
}
