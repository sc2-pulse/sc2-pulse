// The legacy character modal and the signed-in account's followings, for
// player links. REMOVE WHEN: Phase 5 (`character` feature) for the modal;
// Phase 6 (`personal`) for the followings.

import "./legacyGlobals";

/** Legacy `CharacterUtil.showCharacterInfo`: loads and opens the modal. */
export function openLegacyCharacter(characterId: number): void {
  void CharacterUtil.showCharacterInfo(null, String(characterId));
}

/**
 * Whether the signed-in account follows the account. Read while rendering,
 * so it's false without the legacy page (server rendering).
 */
export function isLegacyFollowedAccount(accountId: number): boolean {
  if (typeof Session === "undefined") return false;
  const following = Session.currentFollowing;
  return (
    following != null &&
    Object.values(following).some(
      (entry) => entry.followingAccountId === accountId,
    )
  );
}
