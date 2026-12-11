import { useEffect, useState } from "react";

/** The value once it hasn't changed for `delayMillis` (legacy `ctl-delay`). */
export function useDebouncedValue<T>(value: T, delayMillis: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMillis);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMillis]);
  return debounced;
}
