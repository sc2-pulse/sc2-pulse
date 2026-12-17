// The signed-in account for legacy code that still reads `Session`: the
// all-reports view and votes, the reveal modal, the re-auth dialog. React owns
// the data (`core/auth/myAccount`). REMOVE WHEN: Phase 6 (`reports`,
// `reveal`; router takeover for the re-auth dialog).

import "./legacyGlobals";
import type { CommonPersonalData } from "../core/queries/personal";

/** Legacy `PersonalUtil.getMyAccount` → `Session.current*`. */
export function setLegacyAccount(data: CommonPersonalData | null): void {
  Session.currentAccount = data?.account ?? null;
  Session.currentFollowing = data?.accountFollowings ?? null;
  Session.currentRoles = data?.roles ?? null;
}
