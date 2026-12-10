import { useEffect, useState, type RefObject } from "react";

/**
 * Whether the element is laid out with a non-zero size; false while it is
 * in a hidden tab. Legacy created charts once their canvas got a size
 * (`ChartUtil.observeCharts`).
 */
export function useHasSize(ref: RefObject<Element | null>): boolean {
  const [hasSize, setHasSize] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return;
      const { width, height } = entry.contentRect;
      setHasSize(width > 0 && height > 0);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return hasSize;
}
