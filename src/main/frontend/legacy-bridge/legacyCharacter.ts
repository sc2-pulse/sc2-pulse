// The legacy page around the character view (`features/character`): its BS4
// modal and history, the legacy modals that read the shown character (report
// form, reveal). REMOVE WHEN: Phase 6 (router takeover for the modal and
// history; `reports`/`reveal` for the shown character).

import "./legacyGlobals";
import { documentTitle } from "../core/browser/environment";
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
 * Votes of an evidence after a vote in the character view: the legacy
 * all-reports view shows the same evidence (legacy `onEvidenceVote`).
 */
export function updateLegacyEvidenceVotes(
  votes: readonly LadderEvidenceVote[],
): void {
  CharacterUtil.updateEvidenceVotes(votes);
}
