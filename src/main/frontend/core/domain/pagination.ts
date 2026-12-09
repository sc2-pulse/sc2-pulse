// Cursor pagination model ported from legacy static/script/Pagination.js and
// PaginationUtil.js (without the DOM). Every pagination of the site has 0
// side buttons, so only the four fixed buttons are ported:
// First, "<", ">", Last.

import { NAVIGATION_DIRECTION, PAGE_TYPE } from "./enums";
import type { NavigationDirection, PageType } from "./enums";

export const CURSOR_PAGE_NUMBER = 2;
export const CURSOR_DISABLED_PREV_PAGE_NUMBER = 1;
export const CURSOR_DISABLED_NEXT_PAGE_NUMBER = 3;

export interface CursorNavigation {
  readonly before?: string | null;
  readonly after?: string | null;
}

/** Cursor params of a direction, e.g. `{after: "token"}` for forward. */
export type PageParams = Readonly<Partial<Record<"before" | "after", string>>>;

export interface PaginationButton {
  readonly pageType: PageType;
  readonly label: string;
  /** Pages to move: -1 back, 1 forward (legacy `data-page-count`). */
  readonly count: number;
  /** Legacy `data-page-number`: 0 for First, the current page otherwise. */
  readonly pageNumber: number;
  readonly enabled: boolean;
  readonly params: PageParams;
}

export interface CursorMeta {
  readonly page: number;
  readonly pageDiff: number;
  readonly isLastPage: boolean;
}

/** Legacy `Pagination.update` params; First/Last have none. */
export function pageParams(
  navigation: CursorNavigation,
  direction: NavigationDirection,
): PageParams {
  const value = navigation[direction.relativePosition];
  return value == null ? {} : { [direction.relativePosition]: value };
}

/** Legacy `PaginationUtil.updatePagination` with 0 side buttons. */
export function paginationButtons(
  navigation: CursorNavigation,
  currentPage: number,
  isLastPage: boolean,
): readonly PaginationButton[] {
  const backward = pageParams(navigation, NAVIGATION_DIRECTION.BACKWARD);
  const forward = pageParams(navigation, NAVIGATION_DIRECTION.FORWARD);
  return [
    {
      pageType: PAGE_TYPE.FIRST,
      label: "First",
      count: 1,
      pageNumber: 0,
      enabled: currentPage !== 1,
      params: {},
    },
    {
      pageType: PAGE_TYPE.GENERAL,
      label: "<",
      count: -1,
      pageNumber: currentPage,
      enabled: currentPage - 1 >= 1,
      params: backward,
    },
    {
      pageType: PAGE_TYPE.GENERAL,
      label: ">",
      count: 1,
      pageNumber: currentPage,
      enabled: !isLastPage,
      params: forward,
    },
    // Legacy never enables Last: cursors can't jump to the end.
    {
      pageType: PAGE_TYPE.LAST,
      label: "Last",
      count: 1,
      pageNumber: currentPage,
      enabled: false,
      params: {},
    },
  ];
}

/**
 * Legacy `Pagination.disableNext`: after an empty page, buttons moving at
 * least `minCount` pages are disabled, First excluded.
 */
export function disableNext(
  buttons: readonly PaginationButton[],
  minCount = 1,
): readonly PaginationButton[] {
  return buttons.map((button) =>
    button.count >= minCount && button.pageNumber !== 0
      ? { ...button, enabled: false }
      : button,
  );
}

interface CursorResult {
  readonly result?: readonly unknown[] | null;
  readonly navigation?: CursorNavigation | null;
}

/** Legacy `PaginationUtil.createCursorMeta`. */
export function createCursorMeta(
  result: CursorResult | null | undefined,
  isFirstPage: boolean,
  direction: NavigationDirection,
): CursorMeta {
  let page: number;
  if (result?.result != null && result.result.length < 1) {
    page =
      direction === NAVIGATION_DIRECTION.BACKWARD
        ? CURSOR_DISABLED_PREV_PAGE_NUMBER
        : CURSOR_DISABLED_NEXT_PAGE_NUMBER;
  } else {
    page = isFirstPage ? CURSOR_DISABLED_PREV_PAGE_NUMBER : CURSOR_PAGE_NUMBER;
  }
  return {
    page,
    pageDiff: direction === NAVIGATION_DIRECTION.FORWARD ? 1 : -1,
    isLastPage: result?.navigation?.after == null,
  };
}

/** Legacy `PaginationUtil.setEmptyResultMeta`, without mutation. */
export function emptyResultMeta(
  meta: CursorMeta,
  direction: NavigationDirection,
): CursorMeta {
  return direction === NAVIGATION_DIRECTION.FORWARD
    ? { ...meta, page: CURSOR_DISABLED_NEXT_PAGE_NUMBER, isLastPage: true }
    : { ...meta, page: CURSOR_DISABLED_PREV_PAGE_NUMBER };
}
