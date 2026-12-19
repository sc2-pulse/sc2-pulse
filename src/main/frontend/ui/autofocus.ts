// Popup modals focus their `[autofocus]` element when they are shown, like
// legacy `ElementUtil.autofocus` (ui/Modal). React's `autoFocus` renders no
// attribute and would focus before the modal takes the focus: a callback ref
// that sets the attribute.
export function markAutofocus(element: HTMLElement | null): void {
  element?.setAttribute("autofocus", "");
}
