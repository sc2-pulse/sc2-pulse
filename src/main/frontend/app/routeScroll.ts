// Scroll positions of route changes (decision log 2026-12-19, takeover item
// 4): a new URL's content (direct load, in-app link) scrolls into view once
// loaded, like legacy `HistoryUtil.restoreState`; back/forward and reloads
// restore the entry's position, like the browser does for pages; tab
// switches and in-place loads keep the position. Views that record their
// URL after showing it (form results, pages) scroll themselves.

import {
  pageScrollY,
  scrollPageTo,
  scrollShownIntoView,
  setManualScrollRestoration,
  subscribeWindowEvent,
} from "../core/browser/environment";
import type { KeyValueStorage } from "../core/settings/storage";
import type { AppRouter } from "./router";
import type { RequestStatus } from "./services/requestStatus";
import { isShownByView } from "./services/navigation";

/** Session storage key of the entries' positions (reloads restore them). */
export const SCROLL_POSITIONS_KEY = "sc2pulse-scroll-positions";
/** The newest entries kept in the session storage. */
const SAVED_POSITIONS_MAX = 100;

type NavigationKind = "load" | "push" | "pop";

function readPositions(storage: KeyValueStorage): Map<string, number> {
  try {
    const saved: unknown = JSON.parse(
      storage.getItem(SCROLL_POSITIONS_KEY) ?? "[]",
    );
    if (!Array.isArray(saved)) return new Map();
    return new Map(
      saved.filter(
        (entry): entry is [string, number] =>
          Array.isArray(entry) &&
          typeof entry[0] === "string" &&
          typeof entry[1] === "number",
      ),
    );
  } catch {
    return new Map();
  }
}

function writePositions(
  storage: KeyValueStorage,
  positions: ReadonlyMap<string, number>,
): void {
  try {
    storage.setItem(
      SCROLL_POSITIONS_KEY,
      JSON.stringify([...positions].slice(-SAVED_POSITIONS_MAX)),
    );
  } catch {
    // Full storage: reloads start at the top, like a new navigation.
  }
}

/**
 * Runs `task` once no request is pending (the route's content is loaded);
 * returns its cancellation.
 */
function afterRequests(
  requestStatus: RequestStatus,
  task: () => void,
): () => void {
  if (requestStatus.getState().pending === 0) {
    task();
    return () => undefined;
  }
  const unsubscribe = requestStatus.subscribe(() => {
    if (requestStatus.getState().pending !== 0) return;
    unsubscribe();
    task();
  });
  return unsubscribe;
}

/**
 * Handles the scroll position of the router's navigations; returns its
 * removal. Browser only: call once the router exists, before it renders.
 * The positions of the session's entries are kept in `storage` (the session
 * storage) for reloads.
 */
export function setupRouteScroll(
  router: AppRouter,
  requestStatus: RequestStatus,
  storage: KeyValueStorage,
): () => void {
  setManualScrollRestoration();
  const positions = readPositions(storage);
  // The search each scroll target last showed: the same content (another tab
  // of it, a section shown again) doesn't scroll.
  const shownSearch = new Map<string, string>();
  let kind: NavigationKind = "load";
  let cancelScroll: () => void = () => undefined;

  const save = (key: string | undefined) => {
    if (key === undefined) return;
    positions.delete(key);
    positions.set(key, pageScrollY());
  };
  const unsubscribeHistory = router.history.subscribe(({ action }) => {
    if (kind === "load" && action.type === "REPLACE") return;
    kind = action.type === "PUSH" || action.type === "REPLACE" ? "push" : "pop";
  });
  const unsubscribeLeave = router.subscribe("onBeforeNavigate", (event) => {
    cancelScroll();
    save(event.fromLocation?.state.__TSR_key);
  });
  const unsubscribeRendered = router.subscribe("onRendered", (event) => {
    const location = event.toLocation;
    const current = kind;
    kind = "push";
    const saved = positions.get(location.state.__TSR_key ?? "");
    const target: string | undefined =
      router.state.matches.at(-1)?.staticData.scrollTo;
    const previousSearch =
      target === undefined ? undefined : shownSearch.get(target);
    if (target !== undefined) shownSearch.set(target, location.searchStr);
    if (current !== "push" && saved !== undefined) {
      cancelScroll = afterRequests(requestStatus, () => {
        scrollPageTo(saved);
      });
      return;
    }
    if (
      current !== "pop" &&
      target !== undefined &&
      location.searchStr !== "" &&
      location.searchStr !== previousSearch &&
      !isShownByView(location.state)
    )
      cancelScroll = afterRequests(requestStatus, () => {
        scrollShownIntoView(target);
      });
  });
  // Reloads and pages left for other documents restore the position.
  const unsubscribePageHide = subscribeWindowEvent("pagehide", () => {
    save(router.history.location.state.__TSR_key);
    writePositions(storage, positions);
  });
  return () => {
    cancelScroll();
    unsubscribeHistory();
    unsubscribeLeave();
    unsubscribeRendered();
    unsubscribePageHide();
  };
}
