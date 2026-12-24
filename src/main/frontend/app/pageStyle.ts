import { useEffect } from "react";
import { setStyleOverride } from "../core/browser/styleOverride";
import { applyDocumentTheme } from "../core/browser/theme";
import { CHART_ASPECT_RATIOS } from "../core/charts/chartSize";
import { CHART_HEIGHT_GROUP, CHEATERS_VISIBLE } from "../core/settings/keys";
import { useRuntimeConfig } from "../ui/runtimeConfig";
import { useRadioGroupSetting, useSetting } from "../ui/settings";
import { useThemePreference } from "../ui/theme";

export const CHEATER_VISIBILITY_SELECTOR =
  "#cheater-visibility, #ladder .team-cheater";
/** Chart placeholders have the charts' aspect ratio. */
export const CHART_ASPECT_RATIO_SELECTOR =
  "#chart-aspect-ratio, .container-chart";

/**
 * The page's settings outside React's markup: the document theme, the ladder's
 * cheater rows, chart placeholder sizes.
 */
export function usePageStyle(): void {
  const { contextPath } = useRuntimeConfig();
  const themePreference = useThemePreference();
  const cheatersVisible = useSetting(CHEATERS_VISIBLE);
  const [chartHeight] = useRadioGroupSetting(CHART_HEIGHT_GROUP);
  useEffect(() => {
    applyDocumentTheme(themePreference, contextPath);
  }, [themePreference, contextPath]);
  useEffect(() => {
    setStyleOverride(
      CHEATER_VISIBILITY_SELECTOR,
      cheatersVisible ? null : "display: none !important;",
    );
  }, [cheatersVisible]);
  useEffect(() => {
    setStyleOverride(
      CHART_ASPECT_RATIO_SELECTOR,
      `aspect-ratio: ${String(CHART_ASPECT_RATIOS[chartHeight])}/1 !important;`,
    );
  }, [chartHeight]);
}
