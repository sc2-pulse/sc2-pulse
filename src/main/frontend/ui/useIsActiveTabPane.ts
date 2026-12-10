import { useEffect, useState, type RefObject } from "react";

/**
 * Whether the element's Bootstrap tab pane is the active one. Legacy ran
 * lazy tab tasks when their tab was shown (`ElementUtil.ELEMENT_TASKS`).
 */
export function useIsActiveTabPane(ref: RefObject<Element | null>): boolean {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const pane = ref.current?.closest(".tab-pane");
    if (pane == null) return;
    const update = () => {
      setActive(pane.classList.contains("active"));
    };
    const observer = new MutationObserver(update);
    observer.observe(pane, { attributes: true, attributeFilter: ["class"] });
    update();
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return active;
}
