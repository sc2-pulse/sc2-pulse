import type { Chart, Plugin } from "chart.js";
import type { Theme } from "../../core/domain/enums";

/** Cursor colors by theme name. */
const CURSOR_COLORS: Readonly<Record<Theme["name"], string>> = Object.freeze({
  light: "black",
  dark: "#d3d3d3",
});

const themes = new WeakMap<Chart, Theme["name"]>();

/** The theme a chart's cursor follows. */
export function setCursorTheme(chart: Chart, theme: Theme): void {
  themes.set(chart, theme.name);
}

// Legacy ChartUtil.CURSOR_PLUGIN: a dotted vertical line at the hovered x of
// line charts, behind the datasets.
export const CURSOR_PLUGIN: Plugin = {
  id: "cursor",
  afterDraw: (chart: Chart) => {
    const active = chart.tooltip?.getActiveElements()[0];
    const type = "type" in chart.config ? chart.config.type : undefined;
    if (type !== "line" || active === undefined) return;
    const { ctx } = chart;
    const x = active.element.x;
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    ctx.beginPath();
    ctx.moveTo(x, chart.legend?.bottom ?? chart.chartArea.top);
    ctx.lineTo(x, chart.chartArea.bottom);
    ctx.setLineDash([1, 2]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = CURSOR_COLORS[themes.get(chart) ?? "light"];
    ctx.stroke();
    ctx.restore();
  },
};
