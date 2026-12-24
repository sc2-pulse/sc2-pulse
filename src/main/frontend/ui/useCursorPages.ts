import { useEffect, useEffectEvent, useReducer } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import { useInfiniteScroll } from "./useInfiniteScroll";

/** A loaded page: its items and the next page's cursor (null: the last page). */
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly after: string | null;
}

/** What a list shows; pages of another one are dropped. */
interface CursorList {
  readonly key: string;
  readonly filter: string;
}

interface CursorPages<T> {
  readonly list: CursorList;
  /** The items are another filter's, until the first page replaces them. */
  readonly isReplacing: boolean;
  readonly items: readonly T[];
  readonly after: string | null;
  readonly status: LoadingStatus;
}

function firstPage<T>(
  list: CursorList,
  previousItems: readonly T[] = [],
): CursorPages<T> {
  return {
    list,
    isReplacing: previousItems.length > 0,
    items: previousItems,
    after: null,
    status: LOADING_STATUS.NONE,
  };
}

function isSameList(a: CursorList, b: CursorList): boolean {
  return a.key === b.key && a.filter === b.filter;
}

// Pages of a former list (in flight while it changed) are dropped.
type CursorPagesAction<T> =
  | { readonly type: "reset"; readonly list: CursorList }
  | { readonly type: "loading"; readonly list: CursorList }
  | {
      readonly type: "loaded";
      readonly list: CursorList;
      readonly page: CursorPage<T>;
    }
  | { readonly type: "failed"; readonly list: CursorList };

function cursorPagesReducer<T>(
  pages: CursorPages<T>,
  action: CursorPagesAction<T>,
): CursorPages<T> {
  if (action.type === "reset")
    return firstPage(
      action.list,
      action.list.key === pages.list.key ? pages.items : [],
    );
  if (!isSameList(action.list, pages.list)) return pages;
  switch (action.type) {
    case "loading":
      return { ...pages, status: LOADING_STATUS.IN_PROGRESS };
    case "loaded": {
      // The server sends a next cursor for full pages only.
      const { items, after } = action.page;
      return {
        ...pages,
        isReplacing: false,
        items: pages.isReplacing ? items : [...pages.items, ...items],
        after,
        status: after === null ? LOADING_STATUS.COMPLETE : LOADING_STATUS.NONE,
      };
    }
    case "failed":
      return {
        ...pages,
        isReplacing: false,
        items: pages.isReplacing ? [] : pages.items,
        status: LOADING_STATUS.ERROR,
      };
  }
}

export interface CursorPagesOptions<T> {
  /** The list starts over, empty, when it changes, e.g. another entity. */
  readonly key: string;
  /**
   * The list starts over when it changes too, but the shown items stay until
   * the first page replaces them; none after a failure.
   */
  readonly filter?: string | undefined;
  /** Whether pages may load, e.g. while the tab is shown. */
  readonly enabled: boolean;
  /** Loads the page after the cursor; null for the first page. */
  readonly loadPage: (after: string | null) => Promise<CursorPage<T>>;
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
  filter = "",
  enabled,
  loadPage,
}: CursorPagesOptions<T>): CursorPagesResult<T> {
  const [pages, dispatch] = useReducer(
    cursorPagesReducer<T>,
    { key, filter },
    (list) => firstPage<T>(list),
  );
  const list: CursorList = { key, filter };
  const isCurrent = isSameList(pages.list, list);
  if (!isCurrent) dispatch({ type: "reset", list });
  const canLoad = enabled && isCurrent && pages.status === LOADING_STATUS.NONE;
  const loadNext = () => {
    if (!canLoad) return;
    dispatch({ type: "loading", list });
    loadPage(pages.after).then(
      (page) => {
        dispatch({ type: "loaded", list, page });
      },
      () => {
        dispatch({ type: "failed", list });
      },
    );
  };
  const isReplacementDue = canLoad && pages.isReplacing;
  const replace = useEffectEvent(loadNext);
  useEffect(() => {
    if (isReplacementDue) replace();
  }, [isReplacementDue]);
  const observeIndicator = useInfiniteScroll(
    loadNext,
    canLoad && !pages.isReplacing,
  );
  return {
    items: isCurrent ? pages.items : [],
    isReplacing: pages.isReplacing,
    status:
      isCurrent && !pages.isReplacing ? pages.status : LOADING_STATUS.NONE,
    observeIndicator,
  };
}
