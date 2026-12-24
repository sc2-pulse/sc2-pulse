// URL changes of feature controllers: a form or a page shows its result, then
// records it as the route's URL. The app implements it with the router.

/** Records `path?search`; the context path is added. */
export type RecordUrl = (path: string, search: URLSearchParams) => void;

export interface AppNavigation {
  /** The shown route's path without the context path, e.g. "/ladder/race". */
  readonly currentPath: () => string;
  /** The shown route's search. */
  readonly currentSearch: () => URLSearchParams;
  /**
   * Call it when a request starts, the returned function once its result is
   * shown. That records the result's URL as a new history entry; the current
   * URL is replaced instead, like legacy history skipped repeated states.
   * Nothing is recorded if the user navigated since the request started: a
   * slow result doesn't pull them back.
   */
  readonly prepareShow: () => RecordUrl;
  /**
   * Shows a view's URL, which its route loads: a new history entry, the
   * current URL is replaced. The view scrolls itself.
   */
  readonly show: (path: string, search?: URLSearchParams) => void;
}
