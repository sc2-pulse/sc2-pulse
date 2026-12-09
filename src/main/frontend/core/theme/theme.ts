// Theme selection ported from legacy Session.js (`refreshTheme`, `setTheme`,
// `setChartTheme`). Applying the theme to the document stays legacy until the
// settings feature migrates.

import { THEME } from "../domain/enums";
import type { Theme } from "../domain/enums";
import { findEnumOfName } from "../domain/enumUtil";
import { THEME_DARK, THEME_LIGHT } from "../settings/keys";
import type { SettingsStore } from "../settings/settingsStore";

export type ThemePreference = Theme | "device";

/** An explicit light/dark choice wins over the device theme. */
export function readThemePreference(settings: SettingsStore): ThemePreference {
  if (settings.get(THEME_LIGHT)) return THEME.LIGHT;
  if (settings.get(THEME_DARK)) return THEME.DARK;
  return "device";
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDarkColorScheme: boolean,
): Theme {
  if (preference !== "device") return preference;
  return prefersDarkColorScheme ? THEME.DARK : THEME.LIGHT;
}

export const THEME_COOKIE = "theme";
const THEME_COOKIE_MAX_AGE_SECONDS = 315_360_000;

/**
 * The cookie the server reads to render the theme stylesheet and body class
 * before scripts run.
 */
export function themeCookie(theme: Theme, contextPath: string): string {
  return (
    `${THEME_COOKIE}=${theme.name}` +
    `;path=${contextPath}/` +
    `;max-age=${String(THEME_COOKIE_MAX_AGE_SECONDS)}` +
    ";secure;SameSite=Lax"
  );
}

/** Theme of the theme cookie; light without a valid cookie. */
export function parseThemeCookie(value: string | undefined): Theme {
  return (
    (value === undefined ? undefined : findEnumOfName(value, THEME)) ??
    THEME.LIGHT
  );
}

/** Chart y-axis grid and border color. */
export const CHART_GRID_COLOR: Readonly<Record<Theme["name"], string>> =
  Object.freeze({ light: "rgba(0,0,0,0.1)", dark: "#242a30" });
