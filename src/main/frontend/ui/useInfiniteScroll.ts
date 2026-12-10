import { useEffect, useEffectEvent, useState } from "react";

// Legacy ElementUtil.INFINITE_SCROLL_OPTIONS: load when within 10% of the viewport height.
const ROOT_MARGIN = "10% 0px";

/**
 * Calls `onReach` whenever the returned ref's element comes near the viewport while
 * `enabled` (e.g. not loading and more pages exist).
 */
export function useInfiniteScroll(
  onReach: () => void,
  enabled: boolean,
): (element: Element | null) => void {
  const [element, setElement] = useState<Element | null>(null);
  const reach = useEffectEvent(onReach);
  useEffect(() => {
    if (!enabled || element === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) reach();
      },
      { rootMargin: ROOT_MARGIN },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [element, enabled]);
  return setElement;
}
