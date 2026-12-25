// When a chart tab is shown, every pane of its tab content gets the tallest
// pane's height as min-height, so switching tabs doesn't move the page. Inactive
// panes are measured hidden: they need `c-height-linked` (laid out, invisible).
// Panes that weren't opened yet are empty: the page grows when a taller one is.
export function linkTabPaneHeights(pane: Element): void {
  const content = pane.closest<HTMLElement>(".tab-content");
  if (content === null) return;
  const panes = Array.from(
    content.querySelectorAll<HTMLElement>(":scope > .tab-pane"),
  );
  // Keeps the page's height, and so its scroll position, while the panes are
  // measured without their linked heights.
  content.style.minHeight = `${String(content.clientHeight)}px`;
  for (const tabPane of panes) tabPane.style.minHeight = "";
  const maxHeight = Math.max(...panes.map((tabPane) => tabPane.clientHeight));
  for (const tabPane of panes)
    tabPane.style.minHeight = `${String(maxHeight)}px`;
  content.style.minHeight = "";
}
