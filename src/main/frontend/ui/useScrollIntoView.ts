import { useEffect, type RefObject } from "react";

/**
 * Scrolls the element into view whenever `trigger` changes to a non-null
 * value, e.g. a new search result (legacy `Util.scrollIntoViewById` after
 * rendering).
 */
export function useScrollIntoView(
  ref: RefObject<Element | null>,
  trigger: unknown,
): void {
  useEffect(() => {
    if (trigger == null) return;
    ref.current?.scrollIntoView();
  }, [ref, trigger]);
}
