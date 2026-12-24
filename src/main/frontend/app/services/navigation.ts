import type { RouterHistory } from "@tanstack/react-router";
import type { AppNavigation } from "../../core/services/navigation";

/** What the navigation needs of the router. */
export interface NavigationRouter {
  readonly history: RouterHistory;
  /** The shown route's path without the context path. */
  readonly currentPath: () => string;
  readonly currentSearch: () => URLSearchParams;
}

/** {@link AppNavigation} of the router, bound once the router exists. */
export interface RouterNavigation extends AppNavigation {
  readonly bind: (router: NavigationRouter) => void;
  /**
   * Pushes or replaces a full href (context path included).
   *
   * @param scroll false keeps the scroll position
   */
  readonly navigate: (
    href: string,
    replace?: boolean,
    scroll?: boolean,
  ) => void;
  /**
   * Shows a submitted form's full href: its route loads it. Replaces the entry
   * if it's the current URL.
   */
  readonly submit: (href: string) => void;
  /**
   * Call it when a URL's request starts, the returned function to show another
   * search of its route instead: it replaces the entry and scrolls to the
   * result. Nothing happens if the user navigated since the start.
   *
   * @param scroll false keeps the scroll position
   */
  readonly prepareRedirect: (
    scroll?: boolean,
  ) => (search: URLSearchParams) => void;
  /**
   * Closes the shown overlay: back to the history entry it was opened from,
   * or to the home route if it wasn't opened in the app.
   */
  readonly closeOverlay: () => void;
  /** The overlays' back button (legacy `close-left`). */
  readonly back: () => void;
}

/**
 * History state of overlay entries: the index of the entry the overlay was
 * opened from. Overlays opened from overlays (another character, a tab)
 * keep it, so closing leaves them all.
 */
const OVERLAY_FROM = "overlayFrom";

/**
 * History state of entries whose route doesn't scroll: a view recorded them with
 * `prepareShow` after showing and scrolling itself, a tab was switched, or a bare
 * route opened its default search.
 */
const KEEPS_SCROLL = "keepsScroll";

/** The state of an entry whose route keeps the scroll position. */
export function keepScrollState(): object {
  return { [KEEPS_SCROLL]: true };
}

/** Whether the entry's route keeps the scroll position. */
export function keepsScroll(state: object): boolean {
  return Reflect.get(state, KEEPS_SCROLL) === true;
}

/** History state of entries a submitted form navigated to (`submit`). */
const SUBMITTED = "submitted";

/**
 * Whether a form was submitted to the entry's URL: its result scrolls into view
 * even if the URL is the same.
 */
export function isSubmitted(state: object): boolean {
  return Reflect.get(state, SUBMITTED) === true;
}

function hrefOf(path: string, search: URLSearchParams): string {
  const query = search.toString();
  return query === "" ? path : `${path}?${query}`;
}

function overlayFrom(state: object): number | undefined {
  const from: unknown = Reflect.get(state, OVERLAY_FROM);
  return typeof from === "number" ? from : undefined;
}

/**
 * @param isOverlayPath whether a path (without the context path) is an
 * overlay route
 */
export function createRouterNavigation(
  contextPath: string,
  isOverlayPath: (path: string) => boolean = () => false,
): RouterNavigation {
  let bound: NavigationRouter | null = null;
  const router = (): NavigationRouter => {
    if (bound === null) throw new Error("Navigation before the router exists");
    return bound;
  };
  const pathInContext = (href: string) => {
    const { pathname } = new URL(href, "http://localhost");
    return pathname.startsWith(contextPath)
      ? pathname.substring(contextPath.length)
      : pathname;
  };
  // The state of a new entry at `href`.
  const stateOf = (href: string): object | undefined => {
    if (!isOverlayPath(pathInContext(href))) return undefined;
    const { location } = router().history;
    const from = isOverlayPath(pathInContext(location.pathname))
      ? overlayFrom(location.state)
      : location.state.__TSR_index;
    return from === undefined ? undefined : { [OVERLAY_FROM]: from };
  };
  const record = (href: string, replace: boolean, extra?: object) => {
    const { history } = router();
    const state =
      extra === undefined ? stateOf(href) : { ...stateOf(href), ...extra };
    if (replace) history.replace(href, state);
    else history.push(href, state);
  };
  const recordShown = (path: string, search: URLSearchParams) => {
    const { location } = router().history;
    const href = contextPath + hrefOf(path, search);
    record(href, location.pathname + location.search === href, {
      [KEEPS_SCROLL]: true,
    });
  };
  const navigate = (href: string, replace = false, scroll = true) => {
    record(href, replace, scroll ? undefined : keepScrollState());
  };
  return {
    bind: (next) => {
      bound = next;
    },
    navigate,
    submit: (href) => {
      const { location } = router().history;
      record(href, location.pathname + location.search === href, {
        [SUBMITTED]: true,
      });
    },
    currentPath: () => router().currentPath(),
    currentSearch: () => router().currentSearch(),
    prepareRedirect: (scroll = true) => {
      const { __TSR_key: startKey } = router().history.location.state;
      return (search) => {
        const { location } = router().history;
        if (location.state.__TSR_key !== startKey) return;
        record(
          hrefOf(location.pathname, search),
          true,
          scroll ? { [SUBMITTED]: true } : keepScrollState(),
        );
      };
    },
    prepareShow: () => {
      const { __TSR_key: startKey } = router().history.location.state;
      return (path, search) => {
        const { location } = router().history;
        // Every navigation has another key, also a replacing one.
        if (location.state.__TSR_key !== startKey) return;
        recordShown(path, search);
      };
    },
    show: (path, search = new URLSearchParams()) => {
      recordShown(path, search);
    },
    closeOverlay: () => {
      const { history } = router();
      const { state } = history.location;
      const from = overlayFrom(state);
      if (from !== undefined && from < state.__TSR_index)
        history.go(from - state.__TSR_index);
      else navigate(`${contextPath}/`);
    },
    back: () => {
      router().history.back();
    },
  };
}
