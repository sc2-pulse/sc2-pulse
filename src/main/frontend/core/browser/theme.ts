// Applies the theme to the document, ported from legacy `Session.setTheme`
// and `setDocumentTheme`: the body class, the Bootstrap theme stylesheet
// (before `#bootstrap-theme-override`) and the theme cookie the server renders
// the next page with.

import { THEME, type Theme } from "../domain/enums";
import { themeCookie } from "../theme/theme";

const OVERRIDE_ID = "bootstrap-theme-override";
// Legacy: the old stylesheet goes once the new one loaded, at the latest then.
const OLD_LINK_REMOVAL_MILLIS = 5000;

const linkId = (theme: Theme) => `bootstrap-theme-${theme.name}`;

function stylesheetHref(theme: Theme, contextPath: string): string {
  return theme === THEME.DARK
    ? `${contextPath}/static/bootstrap-dark.min.css`
    : `${contextPath}/webjars/bootstrap/css/bootstrap.min.css`;
}

// Removed stylesheets are reused, like legacy `Session.themeLinks`.
const links = new Map<Theme, HTMLLinkElement>();
let removal: ReturnType<typeof setTimeout> | undefined;

function themeLink(theme: Theme, contextPath: string): HTMLLinkElement {
  const existing = document.getElementById(linkId(theme));
  if (existing instanceof HTMLLinkElement) {
    links.set(theme, existing);
    return existing;
  }
  let link = links.get(theme);
  if (link === undefined) {
    link = document.createElement("link");
    link.id = linkId(theme);
    link.rel = "stylesheet";
    link.href = stylesheetHref(theme, contextPath);
    links.set(theme, link);
  }
  return link;
}

export function applyDocumentTheme(theme: Theme, contextPath: string): void {
  const override = document.getElementById(OVERRIDE_ID);
  const old: HTMLLinkElement[] = [];
  for (const other of Object.values(THEME)) {
    if (other === theme) continue;
    document.body.classList.remove(`theme-${other.name}`);
    const link = document.getElementById(linkId(other));
    if (link instanceof HTMLLinkElement) {
      links.set(other, link);
      old.push(link);
    }
  }
  document.body.classList.add(`theme-${theme.name}`);
  const removeOld = () => {
    for (const link of old) link.remove();
  };
  clearTimeout(removal);
  const link = themeLink(theme, contextPath);
  if (override !== null && override.previousElementSibling !== link) {
    link.onload = removeOld;
    override.before(link);
    removal = setTimeout(removeOld, OLD_LINK_REMOVAL_MILLIS);
  } else {
    removeOld();
  }
  document.cookie = themeCookie(theme, contextPath);
}
