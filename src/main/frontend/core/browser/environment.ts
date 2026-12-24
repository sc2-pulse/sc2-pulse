// Browser environment queries.

const PREFERS_DARK_QUERY = "(prefers-color-scheme: dark)";

/** Any touch support. */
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

/** The path without the context path. */
export function getCurrentPathInContext(contextPath: string): string {
  return "/" + location.pathname.substring(contextPath.length + 1);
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

/** Listens to a window event. */
export function subscribeWindowEvent(
  type: string,
  listener: () => void,
): () => void {
  window.addEventListener(type, listener);
  return () => {
    window.removeEventListener(type, listener);
  };
}

/** Whether the page was requested with the search parameter. */
export function hasLocationSearchParam(name: string): boolean {
  return new URLSearchParams(location.search).has(name);
}

/**
 * Marks the page for failures nothing else shows: the body class
 * `js-error-detected`, which Selenium checks.
 */
export function markPageError(): void {
  document.body.classList.add("js-error-detected");
}

/**
 * Reports a caught error like an uncaught one: the window's `error` listeners
 * of the app shell mark the page and send it to analytics.
 */
export function reportPageError(error: unknown): void {
  window.reportError(error);
}

/** Reloads the page, e.g. after a version change. */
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

/** Scrolls the element into view if it exists; nothing otherwise. */
export function scrollIntoViewIfPresent(id: string): void {
  document.getElementById(id)?.scrollIntoView();
}
