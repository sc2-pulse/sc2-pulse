// Browser environment queries ported from legacy Util.js and Session.js.

const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)";

/** Legacy `Util.isMobile`: any touch support. */
export function isTouchDevice(): boolean {
  return (
    navigator.maxTouchPoints > 0 || "ontouchstart" in document.documentElement
  );
}

/** The browser UI language, e.g. "en-US". */
export function getLanguage(): string {
  return navigator.language;
}

/** The user's languages, most preferred first. */
export function getPreferredLanguages(): readonly string[] {
  return navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
}

/** Legacy `Util.getCurrentPathInContext`: the path without the context path. */
export function getCurrentPathInContext(contextPath: string): string {
  return "/" + location.pathname.substring(contextPath.length + 1);
}

/** Path in context with search and hash, e.g. to come back after login. */
export function getCurrentLocationInContext(contextPath: string): string {
  return getCurrentPathInContext(contextPath) + location.search + location.hash;
}

export function prefersDarkColorScheme(): boolean {
  return matchMedia(PREFERS_DARK_QUERY).matches;
}

export function subscribePrefersDarkColorScheme(
  listener: (prefersDark: boolean) => void,
): () => void {
  const query = matchMedia(PREFERS_DARK_QUERY);
  const onChange = (event: MediaQueryListEvent) => {
    listener(event.matches);
  };
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

export function documentTitle(): string {
  return document.title;
}

/** Exposes a value to classic scripts as a `window` property. */
export function setWindowProperty(name: string, value: unknown): void {
  Reflect.set(window, name, value);
}

/** Listens to a window event, e.g. one legacy code dispatches. */
export function subscribeWindowEvent(
  type: string,
  listener: () => void,
): () => void {
  window.addEventListener(type, listener);
  return () => {
    window.removeEventListener(type, listener);
  };
}

/** Dispatches a window event, e.g. one legacy code listens to. */
export function dispatchWindowEvent(type: string): void {
  window.dispatchEvent(new Event(type));
}

/** Id of the active link of a tab list (e.g. `#player-stats-tabs`), null without one. */
export function activeTabLinkId(navId: string): string | null {
  const link = document.querySelector(`#${CSS.escape(navId)} .nav-link.active`);
  return link === null || link.id === "" ? null : link.id;
}

/** Whether the Bootstrap modal is shown (`.show`); false without it. */
export function isModalShown(id: string): boolean {
  return document.getElementById(id)?.classList.contains("show") ?? false;
}

/** Whether the page was requested with the search parameter. */
export function hasLocationSearchParam(name: string): boolean {
  return new URLSearchParams(location.search).has(name);
}

/**
 * Shows the legacy signed-in sections (`.login-user`, the personal tab's
 * tabs) when signed in. REMOVE WHEN: Phase 6 (router takeover: React renders
 * the personal tab).
 */
export function showLegacySignedInSections(signedIn: boolean): void {
  for (const element of document.querySelectorAll(".login-user"))
    element.classList.toggle("d-none", !signedIn);
}

/**
 * Marks the page like legacy `Session.onError`: the body class
 * `js-error-detected`, which Selenium checks, for failures nothing else shows.
 */
export function markPageError(): void {
  document.body.classList.add("js-error-detected");
}

/** Reloads the page (legacy `Session.reload`, e.g. after a version change). */
export function reloadPage(): void {
  location.reload();
}

/** The page's vertical scroll position. */
export function pageScrollY(): number {
  return window.scrollY;
}

export function scrollPageTo(y: number): void {
  window.scrollTo(0, y);
}

/**
 * Back/forward and reloads leave the scroll position to the app, which
 * restores it once the content is there (app/routeScroll).
 */
export function setManualScrollRestoration(): void {
  history.scrollRestoration = "manual";
}

/** Scrolls the element into view if it's shown; nothing otherwise. */
export function scrollShownIntoView(id: string): void {
  const element = document.getElementById(id);
  if (element?.checkVisibility() === true) element.scrollIntoView();
}
