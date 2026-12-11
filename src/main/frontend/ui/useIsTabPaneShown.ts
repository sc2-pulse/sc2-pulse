import { useEffect, useState, type RefObject } from "react";

/**
 * Whether the element's Bootstrap tab pane and every enclosing tab pane are
 * active, i.e. the user looks at the tab. Legacy compared the URL hash, which
 * names the deepest shown tab.
 */
export function useIsTabPaneShown(ref: RefObject<Element | null>): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const panes: Element[] = [];
    for (
      let pane = ref.current?.closest(".tab-pane");
      pane != null;
      pane = pane.parentElement?.closest(".tab-pane")
    )
      panes.push(pane);
    if (panes.length === 0) return;
    const update = () => {
      setShown(panes.every((pane) => pane.classList.contains("active")));
    };
    const observer = new MutationObserver(update);
    for (const pane of panes)
      observer.observe(pane, { attributes: true, attributeFilter: ["class"] });
    update();
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return shown;
}
