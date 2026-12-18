// The legacy modals around the report form (`features/reports`): the BS4
// report modal and the generic message modal. REMOVE WHEN: Phase 6 (router
// takeover: React app shell modals).

import "./legacyGlobals";
import { isModalShown } from "../core/browser/environment";

const REPORT_MODAL_ID = "report-character-modal";

/**
 * Hides the report modal (legacy `$("#report-character-modal").modal("hide")`)
 * and resolves once it's hidden: a modal shown during its transition can leave
 * its backdrop behind, blocking the page.
 */
export function hideLegacyReportModal(): Promise<void> {
  if (!isModalShown(REPORT_MODAL_ID)) return Promise.resolve();
  return new Promise((resolve) => {
    // Legacy `hidden.bs.modal` handler: `ElementUtil.resolveElementPromise`.
    ElementUtil.ELEMENT_RESOLVERS.set(REPORT_MODAL_ID, () => {
      resolve();
    });
    $(`#${REPORT_MODAL_ID}`).modal("hide");
  });
}

/** Legacy `BootstrapUtil.showGenericModal`. */
export function showLegacyGenericModal(
  header: string,
  body: string,
): Promise<void> {
  return BootstrapUtil.showGenericModal(header, body).then(() => undefined);
}
