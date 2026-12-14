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
 * Chart.js with the legacy plugins, loaded on first use: it stays out of the
 * main bundle, and the zoom plugin's hammerjs touches `window` on import.
 */
export function loadChartJs(): Promise<typeof Chart> {
  loading ??= (async () => {
    const [chartJs, zoom, annotation, timestack] = await Promise.all([
      import("chart.js"),
      import("chartjs-plugin-zoom"),
      import("chartjs-plugin-annotation"),
      import("chartjs-scale-timestack"),
      import("chartjs-adapter-luxon"),
    ]);
    chartJs.Chart.register(
      ...chartJs.registerables,
      zoom.default,
      annotation.default,
      timestack.TimestackScale,
      CURSOR_PLUGIN,
    );
    // Legacy positioners, selected by the "chart-tooltip-position" setting.
    chartJs.Tooltip.positioners.dataXCursorY = (elements, position) => {
      const element = elements[0]?.element;
      return element === undefined ? position : { x: element.x, y: position.y };
    };
    chartJs.Tooltip.positioners.cursorXCursorY = (_, position) => position;
    return chartJs.Chart;
  })();
  return loading;
}
