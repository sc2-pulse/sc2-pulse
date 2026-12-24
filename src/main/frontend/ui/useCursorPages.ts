import { useInfiniteQuery, type InfiniteData } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import type { QueryDefinition } from "../core/queries/query";
import { SYSTEM_CLOCK } from "../core/time/clock";
import { queryReloadStatus } from "./queryStatus";
import { useInfiniteScroll } from "./useInfiniteScroll";
import { useShownWhileLoading } from "./useShownWhileLoading";

/** A loaded page: its items and the next page's cursor (null: the last page). */
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly after: string | null;
}

export interface CursorPagesOptions<T> {
  /** The list starts over, empty, when it changes, e.g. another entity. */
  readonly key: string;
  /** Whether pages may load, e.g. while the tab is shown. */
  readonly enabled: boolean;
  /**
   * The query of the page after the cursor; null for the first page. If its key
   * changes, e.g. for another filter, the list starts over too, but the shown
   * items stay until the first page replaces them; none after a failure.
   */
  readonly pageQuery: (after: string | null) => QueryDefinition<CursorPage<T>>;
}

export interface CursorPagesResult<T> {
  readonly items: readonly T[];
  /** Another filter's items are shown while the first page loads. */
  readonly isReplacing: boolean;
  /**
   * The next page's legacy loading status: none while more pages may load and
   * while items are replaced, complete at the end.
   */
  readonly status: LoadingStatus;
  /**
   * The loading indicator's callback ref: the next page loads when it nears
   * the viewport.
   */
  readonly observeIndicator: (element: Element | null) => void;
}

/**
 * Infinite scroll over cursor pages (legacy `ElementUtil.infiniteScroll` +
 * `Session.load`): the next page loads while the indicator is near the
 * viewport, one page at a time; a failed page stops the list. The first page
 * of another filter loads at once: the shown items keep the indicator away.
 */
export function useCursorPages<T>({
  key,
  enabled,
  pageQuery,
}: CursorPagesOptions<T>): CursorPagesResult<T> {
  const [openedAt] = useState(() => SYSTEM_CLOCK.now());
  /** The list whose indicator came near the viewport. */
  const [startedKey, setStartedKey] = useState<string | null>(null);
  const isStarted = startedKey === key;
  const query = useInfiniteQuery({
    queryKey: ["cursor-pages", openedAt, key, ...pageQuery(null).queryKey],
    queryFn: ({ pageParam }) => pageQuery(pageParam).queryFn(),
    initialPageParam: null as string | null,
    getNextPageParam: ({ after }) => after,
    enabled: enabled && isStarted,
    // A stale list would request all its pages again. This one is loaded anew
    // whenever it's opened or its filter is selected instead.
    staleTime: Infinity,
    gcTime: 0,
  });
  const loaded = query.data ?? null;
  const shown = useShownWhileLoading<InfiniteData<CursorPage<T>>>(
    loaded,
    // Failed next pages leave the loaded ones.
    loaded === null ? queryReloadStatus(query) : LOADING_STATUS.COMPLETE,
  );
  const isReplacing = loaded === null && shown !== null;
  let status: LoadingStatus = LOADING_STATUS.NONE;
  if (!isReplacing) {
    if (query.isFetching) status = LOADING_STATUS.IN_PROGRESS;
    else if (query.isError) status = LOADING_STATUS.ERROR;
    else if (loaded !== null && !query.hasNextPage)
      status = LOADING_STATUS.COMPLETE;
  }
  const observeIndicator = useInfiniteScroll(
    () => {
      if (isStarted) void query.fetchNextPage();
      else setStartedKey(key);
    },
    enabled && !isReplacing && status === LOADING_STATUS.NONE,
  );
  return {
    items: useMemo(
      () => shown?.pages.flatMap(({ items }) => items) ?? [],
      [shown],
    ),
    isReplacing,
    status,
    observeIndicator,
  };
}
