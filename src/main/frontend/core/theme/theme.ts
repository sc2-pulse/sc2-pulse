// Theme selection ported from legacy Session.js (`refreshTheme`, `setTheme`,
// `setChartTheme`).

import { THEME } from "../domain/enums";
import type { Theme } from "../domain/enums";
import { enumOfName } from "../domain/enumUtil";
import { THEME_GROUP } from "../settings/keys";
import { readRadioGroup } from "../settings/radioGroup";
import type { SettingsStore } from "../settings/settingsStore";

export type ThemePreference = Theme | "device";

/** An explicit light/dark choice wins over the device theme. */
export function readThemePreference(settings: SettingsStore): ThemePreference {
  const preference = readRadioGroup(THEME_GROUP, settings);
  return preference === "device" ? preference : enumOfName(preference, THEME);
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDarkColorScheme: boolean,
): Theme {
  if (preference !== "device") return preference;
  return prefersDarkColorScheme ? THEME.DARK : THEME.LIGHT;
}

const THEME_COOKIE = "theme";
const THEME_COOKIE_MAX_AGE_SECONDS = 315_360_000;

/**
 * The cookie the server reads to render the stylesheets and the body class
 * before scripts run (`GlobalControllerAdvice`). It holds explicit choices
 * only: without one the server renders the device theme, so "device" deletes
 * it.
 */
export function themeCookie(
  preference: ThemePreference,
  contextPath: string,
): string {
  const [value, maxAge] =
    preference === "device"
      ? ["", 0]
      : [preference.name, THEME_COOKIE_MAX_AGE_SECONDS];
  return (
    `${THEME_COOKIE}=${value}` +
    `;path=${contextPath}/` +
    `;max-age=${String(maxAge)}` +
    ";secure;SameSite=Lax"
  );
}

/** Chart y-axis grid and border color. */
export const CHART_GRID_COLOR: Readonly<Record<Theme["name"], string>> =
  Object.freeze({ light: "rgba(0,0,0,0.1)", dark: "#242a30" });
