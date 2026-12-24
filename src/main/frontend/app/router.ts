import { createRouter, type RouterHistory } from "@tanstack/react-router";
import { parseUrlSearch, stringifyUrlSearch } from "../core/domain/urlSearch";
import { AppErrorView } from "./AppErrorView";
import type { AppContext } from "./AppProviders";
import { routeTree } from "./routes";

/**
 * The app router. Search params are plain form encoding (`urlSearch.ts`), the
 * context path is the router's base path.
 */
export function createAppRouter(context: AppContext, history?: RouterHistory) {
  const router = createRouter({
    routeTree,
    context,
    ...(history === undefined ? {} : { history }),
    basepath:
      context.config.contextPath === "" ? "/" : context.config.contextPath,
    parseSearch: parseUrlSearch,
    stringifySearch: stringifyUrlSearch,
    defaultErrorComponent: AppErrorView,
    // Sections keep their scroll position.
    scrollRestoration: false,
  });
  // No scroll to the top after navigations: `routeScroll.ts` scrolls to new
  // content and restores positions on back/forward, some views scroll
  // themselves (results, overlays). The router resets the scroll after every
  // render unless the navigation passed `resetScroll: false`, which history
  // pushes and back/forward can't; its flag is read right after `onResolved`.
  router.subscribe("onResolved", () => {
    router._scroll.n = false;
  });
  const shownLocation = () =>
    router.state.resolvedLocation ?? router.state.location;
  context.navigation.bind({
    history: router.history,
    currentPath: () => shownLocation().pathname,
    currentSearch: () => new URLSearchParams(shownLocation().searchStr),
  });
  return router;
}

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module "@tanstack/react-router" {
  interface Register {
    router: AppRouter;
  }
}
