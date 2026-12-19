// Legacy ChartUtil `linkChartTabsHeight`: when a chart tab is shown, every
// pane of its tab content gets the tallest inactive pane's height as
// min-height, so switching tabs doesn't move the page. Inactive panes are
// measured hidden: they need `c-height-linked` (laid out, invisible) and their
// content (`eager` TabPanes).
export function linkTabPaneHeights(pane: Element): void {
  const content = pane.closest(".tab-content");
  if (content === null) return;
  const panes = Array.from(
    content.querySelectorAll<HTMLElement>(":scope > .tab-pane"),
  );
  let maxHeight = 0;
  for (const tabPane of panes) {
    if (tabPane.classList.contains("active")) continue;
    tabPane.style.minHeight = "";
    maxHeight = Math.max(maxHeight, tabPane.clientHeight);
  }
  for (const tabPane of panes)
    tabPane.style.minHeight = `${String(maxHeight)}px`;
}
