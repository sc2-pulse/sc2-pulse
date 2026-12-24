import { useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";

/**
 * The loaded data, the previous one while it loads; none after a failure. For
 * data shown with what it was loaded with, e.g. its settings or load time.
 *
 * @param loaded memoized; null until it's loaded
 */
export function useShownWhileLoading<T>(
  loaded: T | null,
  status: LoadingStatus,
): T | null {
  const [previous, setPrevious] = useState<T | null>(null);
  let shown = loaded;
  if (status === LOADING_STATUS.ERROR) shown = null;
  else if (status === LOADING_STATUS.IN_PROGRESS) shown = loaded ?? previous;
  if (shown !== previous) setPrevious(shown);
  return shown;
}
