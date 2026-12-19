// URL changes of feature controllers (plan §11.3): a form or a page shows
// its result, then records it as the route's URL. The app implements it
// with the router.

export interface AppNavigation {
  /** The shown route's path without the context path, e.g. "/ladder/race". */
  readonly currentPath: () => string;
  /**
   * Records `path?search` (the context path is added) as a new history
   * entry; the current URL is replaced instead, like legacy history skipped
   * repeated states.
   */
  readonly show: (path: string, search: URLSearchParams) => void;
}
