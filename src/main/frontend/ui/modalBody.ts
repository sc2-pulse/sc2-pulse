// Body state shared with legacy Bootstrap 4 modals during coexistence (plan §7.5): never
// remove state another open modal still needs.
const MODAL_OPEN = "modal-open";
const EMBEDDED_MODAL_OPEN = "modal-open-no-popup";

export type ModalKind = "popup" | "embedded";

const openModals: Record<ModalKind, number> = { popup: 0, embedded: 0 };
let restorePaddingRight: string | undefined;

// Bootstrap 4 replaces the hidden scrollbar with body padding so the page doesn't shift.
function compensateScrollbar(body: HTMLElement): void {
  const scrollbarWidth =
    window.innerWidth - document.documentElement.clientWidth;
  if (scrollbarWidth <= 0) return;
  restorePaddingRight = body.style.paddingRight;
  const padding = Number.parseFloat(getComputedStyle(body).paddingRight) || 0;
  body.style.paddingRight = `${String(padding + scrollbarWidth)}px`;
}

export function lockModalBody(kind: ModalKind): () => void {
  const body = document.body;
  // Embedded modals don't hide the scrollbar (sc2.css overrides modal-open for them).
  if (
    kind === "popup" &&
    openModals.popup === 0 &&
    !body.classList.contains(MODAL_OPEN)
  ) {
    compensateScrollbar(body);
  }
  openModals[kind] += 1;
  body.classList.add(MODAL_OPEN);
  if (kind === "embedded") body.classList.add(EMBEDDED_MODAL_OPEN);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    openModals[kind] -= 1;
    if (
      kind === "embedded" &&
      openModals.embedded === 0 &&
      document.querySelector(".modal.no-popup.show") === null
    ) {
      body.classList.remove(EMBEDDED_MODAL_OPEN);
    }
    if (
      openModals.popup + openModals.embedded === 0 &&
      document.querySelector(".modal.show") === null
    ) {
      body.classList.remove(MODAL_OPEN);
    }
    if (openModals.popup === 0 && restorePaddingRight !== undefined) {
      body.style.paddingRight = restorePaddingRight;
      restorePaddingRight = undefined;
    }
  };
}
