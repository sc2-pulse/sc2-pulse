// The legacy BS4 modals focus their `[autofocus]` element when they are shown
// (`ElementUtil.autofocus`); React's `autoFocus` would focus it once, hidden,
// and renders no attribute. A callback ref that sets the attribute.
// REMOVE WHEN: Phase 6 (router takeover: React modals).
export function markLegacyAutofocus(element: HTMLElement | null): void {
  element?.setAttribute("autofocus", "");
}
