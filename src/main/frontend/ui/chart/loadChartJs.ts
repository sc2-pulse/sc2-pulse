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
 * bundle, and the zoom plugin's hammerjs touches `window` on import. A failed
 * load isn't kept, the next chart tries again.
 */
export function loadChartJs(): Promise<typeof Chart> {
  loading ??= import("./chartJs")
    .then(({ Chart }) => {
      Chart.register(CURSOR_PLUGIN);
      return Chart;
    })
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

/** Loads Chart.js ahead of the first chart, which reports a failure. */
export function preloadChartJs(): void {
  loadChartJs().catch(() => undefined);
}
