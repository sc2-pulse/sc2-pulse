import type { Chart, ChartType, TooltipPositionerFunction } from "chart.js";
import { CURSOR_PLUGIN } from "./cursorPlugin";

declare module "chart.js" {
  interface TooltipPositionerMap {
    dataXCursorY: TooltipPositionerFunction<ChartType>;
    cursorXCursorY: TooltipPositionerFunction<ChartType>;
  }
}

let loading: Promise<typeof Chart> | undefined;

/**
 * Chart.js with the legacy plugins, loaded once: it stays out of the main
 * bundle, and the zoom plugin's hammerjs touches `window` on import.
 */
export function loadChartJs(): Promise<typeof Chart> {
  loading ??= import("./chartJs").then(({ Chart }) => {
    Chart.register(CURSOR_PLUGIN);
    return Chart;
  });
  return loading;
}
