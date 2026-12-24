// The shown URL and its changes by features' actions. The app implements it with
// the router; the context path is added.

export interface AppNavigation {
  /** The shown route's path without the context path, e.g. "/ladder/race". */
  readonly currentPath: () => string;
  /** The shown route's search. */
  readonly currentSearch: () => URLSearchParams;
  /**
   * Shows a view's URL, which its route loads: a new history entry, the
   * current URL is replaced, like legacy history skipped repeated states. The view
   * scrolls itself.
   */
  readonly show: (path: string, search?: URLSearchParams) => void;
}
