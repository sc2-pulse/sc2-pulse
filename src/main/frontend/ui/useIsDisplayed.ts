import { useEffect, useState, type RefObject } from "react";

/**
 * Whether the element takes horizontal space, i.e. neither it nor an
 * ancestor is `display: none`. Unlike {@link useHasSize}, an empty element
 * counts as displayed.
 */
export function useIsDisplayed(ref: RefObject<Element | null>): boolean {
  const [displayed, setDisplayed] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) return;
      setDisplayed(entry.contentRect.width > 0);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return displayed;
}
