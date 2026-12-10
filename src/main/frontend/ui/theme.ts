import { useSyncExternalStore } from "react";
import {
  prefersDarkColorScheme,
  subscribePrefersDarkColorScheme,
} from "../core/browser/environment";
import { THEME } from "../core/domain/enums";
import type { Theme } from "../core/domain/enums";
import { THEME_GROUP } from "../core/settings/keys";
import { resolveTheme } from "../core/theme/theme";
import { useRadioGroupSetting } from "./settings";

/**
 * The theme the page shows: the theme setting, "device" following the
 * browser's color scheme (legacy `Session.refreshTheme`).
 */
export function useResolvedTheme(): Theme {
  const [preference] = useRadioGroupSetting(THEME_GROUP);
  const prefersDark = useSyncExternalStore(
    subscribePrefersDarkColorScheme,
    prefersDarkColorScheme,
    () => false,
  );
  return resolveTheme(
    preference === "device"
      ? preference
      : preference === "dark"
        ? THEME.DARK
        : THEME.LIGHT,
    prefersDark,
  );
}
