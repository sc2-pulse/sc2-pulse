import { useReducer } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import { useInfiniteScroll } from "./useInfiniteScroll";

/** A loaded page: its items and the next page's cursor (null: the last page). */
export interface CursorPage<T> {
  readonly items: readonly T[];
  readonly after: string | null;
}

/** Pages loaded for one key. */
interface CursorPages<T> {
  readonly key: string;
  readonly items: readonly T[];
  readonly after: string | null;
  readonly status: LoadingStatus;
}

function firstPage<T>(key: string): CursorPages<T> {
  return { key, items: [], after: null, status: LOADING_STATUS.NONE };
}

// Pages of a former key (in flight while the key changed) are dropped.
type CursorPagesAction<T> =
  | { readonly type: "reset"; readonly key: string }
  | { readonly type: "loading"; readonly key: string }
  | {
      readonly type: "loaded";
      readonly key: string;
      readonly page: CursorPage<T>;
    }
  | { readonly type: "failed"; readonly key: string };

function cursorPagesReducer<T>(
  pages: CursorPages<T>,
  action: CursorPagesAction<T>,
): CursorPages<T> {
  if (action.type === "reset") return firstPage(action.key);
  if (action.key !== pages.key) return pages;
  switch (action.type) {
    case "loading":
      return { ...pages, status: LOADING_STATUS.IN_PROGRESS };
    case "loaded": {
      // The server sends a next cursor for full pages only.
      const { items, after } = action.page;
      return {
        ...pages,
        items: [...pages.items, ...items],
        after,
        status: after === null ? LOADING_STATUS.COMPLETE : LOADING_STATUS.NONE,
      };
    }
    case "failed":
      return { ...pages, status: LOADING_STATUS.ERROR };
  }
}

export interface CursorPagesOptions<T> {
  /** The list starts over when it changes, e.g. another entity or filter. */
  readonly key: string;
  /** Whether pages may load, e.g. while the tab is shown. */
  readonly enabled: boolean;
  /** Loads the page after the cursor; null for the first page. */
  readonly loadPage: (after: string | null) => Promise<CursorPage<T>>;
}

export interface CursorPagesResult<T> {
  readonly items: readonly T[];
  /** Legacy loading status: none while more pages may load, complete at the end. */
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
 * viewport, one page at a time; a failed page stops the list.
 */
export function useCursorPages<T>({
  key,
  enabled,
  loadPage,
}: CursorPagesOptions<T>): CursorPagesResult<T> {
  const [pages, dispatch] = useReducer(
    cursorPagesReducer<T>,
    key,
    firstPage<T>,
  );
  if (pages.key !== key) dispatch({ type: "reset", key });
  const canLoad =
    enabled && pages.key === key && pages.status === LOADING_STATUS.NONE;
  const loadNext = () => {
    if (!canLoad) return;
    dispatch({ type: "loading", key });
    loadPage(pages.after).then(
      (page) => {
        dispatch({ type: "loaded", key, page });
      },
      () => {
        dispatch({ type: "failed", key });
      },
    );
  };
  const observeIndicator = useInfiniteScroll(loadNext, canLoad);
  return {
    items: pages.key === key ? pages.items : [],
    status: pages.key === key ? pages.status : LOADING_STATUS.NONE,
    observeIndicator,
  };
}
