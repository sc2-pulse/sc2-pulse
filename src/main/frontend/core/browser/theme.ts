// Applies the theme preference to the document: the body class (sc2.css sets
// the color scheme by it), the Bootstrap stylesheets (before
// `#bootstrap-theme-override`) and the theme cookie the server renders the
// next page with. The server renders the same links (`app.html`,
// `layout/base.html`).

import { THEME, type Theme } from "../domain/enums";
import { themeCookie, type ThemePreference } from "../theme/theme";

const OVERRIDE_ID = "bootstrap-theme-override";
// Changes wait for new stylesheets, at most this long.
const STYLESHEET_LOAD_MILLIS = 5000;
const BODY_CLASSES = ["theme-light", "theme-dark", "theme-device"] as const;

function stylesheetHref(theme: Theme, contextPath: string): string {
  return theme === THEME.DARK
    ? `${contextPath}/static/bootstrap-dark.min.css`
    : `${contextPath}/webjars/bootstrap/css/bootstrap.min.css`;
}

/** "device" has both stylesheets, each for its color scheme. */
function setMedia(
  link: HTMLLinkElement,
  theme: Theme,
  preference: ThemePreference,
): void {
  if (preference === "device")
    link.media = `(prefers-color-scheme: ${theme.name})`;
  else link.removeAttribute("media");
}

// Removed stylesheets are reused.
const links = new Map<Theme, HTMLLinkElement>();
// Ends the wait of a former change.
let pending: AbortController | undefined;

function themeLink(theme: Theme, contextPath: string): HTMLLinkElement {
  const id = `bootstrap-theme-${theme.name}`;
  const existing = document.getElementById(id);
  let link = existing instanceof HTMLLinkElement ? existing : links.get(theme);
  if (link === undefined) {
    link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = stylesheetHref(theme, contextPath);
  }
  links.set(theme, link);
  return link;
}

/**
 * Shows the preference's stylesheets. The current ones stay as they are until
 * the added ones have loaded: the page is never without Bootstrap.
 */
function applyStylesheets(
  preference: ThemePreference,
  contextPath: string,
): void {
  pending?.abort();
  const override = document.getElementById(OVERRIDE_ID);
  if (override === null) return;
  const all = Object.values(THEME).map((theme) => ({
    theme,
    link: themeLink(theme, contextPath),
    wanted: preference === "device" || preference === theme,
  }));
  const added = all.filter(({ link, wanted }) => wanted && !link.isConnected);
  const finish = () => {
    for (const { theme, link, wanted } of all)
      if (wanted) setMedia(link, theme, preference);
      else link.remove();
  };
  if (added.length === 0) {
    finish();
    return;
  }
  const change = new AbortController();
  pending = change;
  const { signal } = change;
  let loading = added.length;
  const timeout = setTimeout(() => {
    change.abort();
    finish();
  }, STYLESHEET_LOAD_MILLIS);
  signal.addEventListener("abort", () => {
    clearTimeout(timeout);
  });
  for (const { theme, link } of added) {
    setMedia(link, theme, preference);
    link.addEventListener(
      "load",
      () => {
        loading--;
        if (loading > 0) return;
        change.abort();
        finish();
      },
      { once: true, signal },
    );
    override.before(link);
  }
}

export function applyDocumentTheme(
  preference: ThemePreference,
  contextPath: string,
): void {
  const name = preference === "device" ? preference : preference.name;
  document.body.classList.remove(...BODY_CLASSES);
  document.body.classList.add(`theme-${name}`);
  applyStylesheets(preference, contextPath);
  document.cookie = themeCookie(preference, contextPath);
}
