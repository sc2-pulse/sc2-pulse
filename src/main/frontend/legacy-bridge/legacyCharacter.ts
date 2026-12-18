// The legacy page around the character view (`features/character`): its BS4
// modal and history. REMOVE WHEN: Phase 6 (router takeover).

import "./legacyGlobals";
import { documentTitle } from "../core/browser/environment";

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
