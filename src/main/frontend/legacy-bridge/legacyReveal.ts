// The legacy page around the reveal view (`features/reveal`): its BS4 modal
// `#modal-reveal-player` and the character view's BS4 tabs. REMOVE WHEN:
// Phase 6 (router takeover: React app shell modals and tabs).

import "./legacyGlobals";
import { isModalShown } from "../core/browser/environment";

const REVEAL_MODAL_ID = "modal-reveal-player";

/**
 * Calls `listener` whenever the reveal modal starts to show (BS4
 * `show.bs.modal`, a jQuery event: native listeners don't get it).
 */
export function onLegacyRevealModalShow(listener: () => void): void {
  $(`#${REVEAL_MODAL_ID}`).on("show.bs.modal", listener);
}

/**
 * Hides the reveal modal (legacy `BootstrapUtil.hideActiveModal`) and
 * resolves once it's hidden.
 */
export function hideLegacyRevealModal(): Promise<void> {
  if (!isModalShown(REVEAL_MODAL_ID)) return Promise.resolve();
  return new Promise((resolve) => {
    // Legacy `hidden.bs.modal` handler: `ElementUtil.resolveElementPromise`.
    ElementUtil.ELEMENT_RESOLVERS.set(REVEAL_MODAL_ID, () => {
      resolve();
    });
    $(`#${REVEAL_MODAL_ID}`).modal("hide");
  });
}

/** Legacy `BootstrapUtil.showTab`, e.g. the character view's Links tab. */
export function showLegacyCharacterTab(tabId: string): Promise<void> {
  return BootstrapUtil.showTab(tabId).then(() => undefined);
}
