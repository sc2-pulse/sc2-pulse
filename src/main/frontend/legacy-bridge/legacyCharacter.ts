// The legacy page around the character view (`features/character`): its BS4
// modal and history, the legacy modals that read the shown character (report
// form, reveal), and the signed-in account's followings. REMOVE WHEN: Phase 6
// (router takeover for the modal and history; `reports`/`reveal` for the
// shown character; `personal` for the followings).

import "./legacyGlobals";
import { documentTitle } from "../core/browser/environment";
import type { AccountFollowing } from "../core/queries/following";
import type { LadderEvidenceVote } from "../core/queries/reports";

/** Legacy `BootstrapUtil.hideActiveModal`: hides the shown modal unless skipped. */
export function hideLegacyModal(skipIds: readonly string[]): Promise<void> {
  return BootstrapUtil.hideActiveModal([...skipIds]).then(() => undefined);
}

/** Legacy `BootstrapUtil.showModal`, e.g. the character view (`player-info`). */
export function showLegacyModal(id: string): Promise<void> {
  return BootstrapUtil.showModal(id).then(() => undefined);
}

/**
 * The history entry of a shown character (legacy `showCharacterInfo`), with
 * the active tab as hash; none while legacy restores history.
 */
export function pushLegacyCharacterHistory(
  characterId: number,
  tabHash: string,
): void {
  const search = `type=character&id=${String(characterId)}`;
  if (!Session.isHistorical)
    HistoryUtil.pushState(
      { type: "character", id: String(characterId) },
      documentTitle(),
      `?${search}&m=1${tabHash}`,
    );
  Session.currentSearchParams = search;
}

/**
 * The shown character for the legacy report form and reveal modal, which read
 * `Model.DATA` (legacy `CharacterUtil.updateCharacterModel`).
 */
export function setLegacyCharacter(character: unknown): void {
  const data = Model.DATA.get(VIEW.CHARACTER);
  data?.set(VIEW_DATA.VAR, character);
  data?.set(VIEW_DATA.SEARCH, {});
}

/**
 * Whether the signed-in account's followings are known (legacy
 * `updateFollowAccountCtl`); false without the legacy page (server rendering).
 */
export function isLegacySignedIn(): boolean {
  return (
    typeof Session !== "undefined" &&
    Session.currentAccount != null &&
    Session.currentFollowing != null
  );
}

/** The signed-in account's id; null until loaded, signed out or server-rendered. */
export function legacySignedInAccountId(): number | null {
  return typeof Session === "undefined"
    ? null
    : (Session.currentAccount?.id ?? null);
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

/** Legacy `FollowUtil.getMyFollowing`: the reloaded followings. */
export function setLegacyFollowings(
  followings: readonly AccountFollowing[],
): void {
  Session.currentFollowing = followings;
}

/**
 * Legacy `FollowUtil.unfollow`: the personal tab's following characters
 * without the account.
 */
export function removeLegacyFollowingCharacters(accountId: number): void {
  const data = Model.DATA.get(VIEW.FOLLOWING_CHARACTERS);
  const characters = data?.get(VIEW_DATA.SEARCH);
  if (!Array.isArray(characters)) return;
  data?.set(
    VIEW_DATA.SEARCH,
    characters.filter(
      (character: { members: { account: { id: number } } }) =>
        character.members.account.id !== accountId,
    ),
  );
  CharacterUtil.updateFollowingCharactersView();
}

/**
 * Votes of an evidence after a vote in the character view: the legacy
 * all-reports view shows the same evidence (legacy `onEvidenceVote`).
 */
export function updateLegacyEvidenceVotes(
  votes: readonly LadderEvidenceVote[],
): void {
  CharacterUtil.updateEvidenceVotes(votes);
}
