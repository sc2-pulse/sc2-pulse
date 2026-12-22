// Chart.js configuration ported from legacy ChartUtil `createGenericChart`
// (bar and line charts, a reference line, custom annotations; percentage
// tooltips come with the features that use them).

import type {
  Chart,
  ChartConfiguration,
  ChartEvent,
  LegendItem,
  Scale,
  TooltipItem,
  TooltipModel,
  TooltipPositionerMap,
} from "chart.js";
import type { AnnotationOptions } from "chartjs-plugin-annotation";
import type { TimestackScaleOptions } from "chartjs-scale-timestack";
import {
  LINE_BORDER_WIDTH,
  type ChartDataset,
  type ChartKind,
} from "../../core/charts/datasets";
import { categoryTickText } from "../../core/charts/ticks";
import { DATE_TIME_OPTIONS } from "../../core/domain/format";
import type { Theme } from "../../core/domain/enums";
import {
  CHART_REFERENCE_LINE_COLOR,
  CHART_ZOOM_BOX_COLORS,
} from "../../core/theme/chartColors";
import { CHART_GRID_COLOR } from "../../core/theme/theme";
import { setCursorTheme } from "./cursorPlugin";

// The plugin's own augmentation doesn't resolve with chart.js 4.5 types.
declare module "chart.js" {
  interface CartesianScaleTypeRegistry {
    timestack: { options: TimestackScaleOptions };
  }
}

export type ChartZoomMode = "x" | "y" | "xy";

/** What legacy declared with `data-chart-*` attributes. */
export interface ChartSpec {
  readonly kind: ChartKind;
  readonly stacked: boolean;
  readonly xType: "time" | "category";
  /** Zoom and pan; null disables them (always on touch devices). */
  readonly zoom: ChartZoomMode | null;
  readonly xTitle: string;
  readonly yTitle: string;
  /** A horizontal reference line at this y (legacy `customAnnotations`). */
  readonly yLine?: number;
  /**
   * Legacy `data-chart-performance="fast"`: no points, straight lines,
   * sampled x ticks.
   */
  readonly fast?: boolean;
}

/** Annotations by name, created on every chart update. */
export type ChartAnnotations = (
  chart: Chart,
) => Readonly<Record<string, AnnotationOptions>>;

export interface ChartYRange {
  readonly min: number;
  readonly max: number;
}

/** Settings and environment the chart follows while it exists. */
export interface ChartEnvironment {
  readonly theme: Theme;
  /** A fixed y axis range; null fits the data. */
  readonly yRange: ChartYRange | null;
  readonly aspectRatio: number;
  readonly beginAtZero: boolean;
  /** Top% axes: the best (lowest) value on top. */
  readonly yReversed: boolean;
  /** Horizontal grid lines (legacy hides them under tier thresholds). */
  readonly yGrid: boolean;
  readonly tooltipPosition: keyof TooltipPositionerMap;
  readonly numberFormat: Intl.NumberFormat;
  readonly decimalFormat: Intl.NumberFormat;
}

export interface ChartCallbacks {
  readonly externalTooltip: (context: {
    chart: Chart;
    tooltip: TooltipModel<ChartKind>;
  }) => void;
  readonly onZoom: () => void;
  /** False cancels panning (the zoom modifier key is down). */
  readonly onPanStart: (event: { srcEvent?: { ctrlKey?: boolean } }) => boolean;
  /** Legacy `createCustomAnnotationsCallback`. */
  readonly annotations?: ChartAnnotations | undefined;
}

/** Zoom with ctrl + wheel/drag, pan with drag (legacy `CHART_ZOOM_MOD_KEY`). */
export const ZOOM_MODIFIER_KEY = "ctrl";

export interface ChartContent {
  readonly labels: readonly (number | string)[];
  readonly datasets: readonly ChartDataset[];
}

export function chartConfiguration(
  spec: ChartSpec,
  content: ChartContent,
  environment: ChartEnvironment,
  callbacks: ChartCallbacks,
): ChartConfiguration<ChartKind> {
  const gridColor = CHART_GRID_COLOR[environment.theme.name];
  return {
    type: spec.kind,
    data: chartData(content),
    options: {
      normalized: true,
      animation: false,
      aspectRatio: environment.aspectRatio,
      maintainAspectRatio: true,
      scales: {
        x: xScale(spec),
        y: {
          title: { display: false, text: spec.yTitle },
          grid: { color: gridColor, display: environment.yGrid },
          border: { color: gridColor },
          ticks: {
            callback: (value) => environment.numberFormat.format(Number(value)),
          },
          stacked: spec.stacked,
          beginAtZero: environment.beginAtZero,
          reverse: environment.yReversed,
          ...(environment.yRange !== null && {
            min: environment.yRange.min,
            max: environment.yRange.max,
          }),
        },
      },
      spanGaps: true,
      hover: { mode: "index", intersect: false },
      layout: { padding: { right: 15 } },
      plugins: {
        tooltip: {
          enabled: false,
          external: callbacks.externalTooltip,
          mode: "index",
          position: environment.tooltipPosition,
          intersect: false,
          callbacks: {
            beforeBody: () => [],
            label: (item) => tooltipLabel(item, environment),
          },
        },
        legend: { onClick: toggleDataset },
        title: { display: false },
        ...annotationPlugin(spec, callbacks.annotations),
        ...(spec.zoom !== null && {
          zoom: {
            pan: {
              enabled: true,
              mode: spec.zoom,
              onPan: callbacks.onZoom,
              onPanStart: ({ event }) => callbacks.onPanStart(event),
            },
            zoom: {
              mode: spec.zoom,
              onZoom: callbacks.onZoom,
              wheel: { enabled: true, modifierKey: ZOOM_MODIFIER_KEY },
              drag: {
                enabled: true,
                modifierKey: ZOOM_MODIFIER_KEY,
                backgroundColor: CHART_ZOOM_BOX_COLORS.background,
                borderColor: CHART_ZOOM_BOX_COLORS.border,
                borderWidth: 0.5,
              },
              pinch: { enabled: false },
            },
            limits: ORIGINAL_LIMITS,
          },
        }),
      },
      elements: { line: { tension: spec.fast === true ? 0 : 0.4 } },
      datasets: { bar: { inflateAmount: 0.33 } },
    },
  };
}

function annotationPlugin(
  spec: ChartSpec,
  annotations: ChartAnnotations | undefined,
): { annotation?: { clip: boolean; annotations: AnnotationRecord } } {
  const yLine: AnnotationRecord =
    spec.yLine === undefined
      ? {}
      : {
          yLine: {
            type: "line",
            yMin: spec.yLine,
            yMax: spec.yLine,
            borderColor: CHART_REFERENCE_LINE_COLOR,
            borderWidth: LINE_BORDER_WIDTH,
            adjustScaleRange: false,
          },
        };
  if (annotations === undefined)
    return spec.yLine === undefined
      ? {}
      : { annotation: { clip: true, annotations: yLine } };
  // The plugin resolves its `annotations` option as scriptable (legacy
  // relied on it); its types don't say so.
  const scriptable = (context: { chart: Chart }): AnnotationRecord => ({
    ...yLine,
    ...annotations(context.chart),
  });
  return {
    annotation: {
      clip: true,
      annotations: scriptable as unknown as AnnotationRecord,
    },
  };
}

type AnnotationRecord = Record<string, AnnotationOptions>;

export function chartData(
  content: ChartContent,
): ChartConfiguration<ChartKind>["data"] {
  return {
    labels: [...content.labels],
    datasets: content.datasets.map((dataset) => ({
      ...dataset,
      data: [...dataset.data],
    })),
  };
}

/** Panning and zooming stay within the data (legacy `updateChartZoomLimits`). */
export const ORIGINAL_LIMITS = Object.freeze({
  x: { min: "original", max: "original" },
  y: { min: "original", max: "original" },
} as const);

function autoSkipPadding(spec: ChartSpec): number {
  if (spec.xType === "time") return 40;
  return spec.kind === "bar" ? 3 : 20;
}

/** Blanks the last tick label (legacy `trimTicks`). */
function trimLastTick(scale: Scale): void {
  const last = scale.ticks.at(-1);
  if (scale.ticks.length <= 1 || last === undefined) return;
  scale.ticks[scale.ticks.length - 1] = { ...last, label: "" };
}

/** Dataset label and value; the tooltip shows them in separate cells. */
function tooltipLabel(
  item: TooltipItem<ChartKind>,
  environment: ChartEnvironment,
): string[] {
  const value = Number(item.raw);
  const format = Number.isInteger(value)
    ? environment.numberFormat
    : environment.decimalFormat;
  return [item.dataset.label ?? "", format.format(value)];
}

/** Legacy `onLegendClick`. */
function toggleDataset(
  this: { chart: Chart },
  _: ChartEvent,
  legendItem: LegendItem,
): void {
  const index = legendItem.datasetIndex;
  if (index === undefined) return;
  const chart = this.chart;
  chart.setDatasetVisibility(index, !chart.isDatasetVisible(index));
  chart.update();
}

type XScaleOptions = NonNullable<
  NonNullable<ChartConfiguration<ChartKind>["options"]>["scales"]
>[string];

function xScale(spec: ChartSpec): XScaleOptions {
  // Fixes axis jitter when panning a zoomed time axis.
  const timeZoom = spec.zoom !== null && spec.xType === "time";
  const common = {
    title: { display: false, text: spec.xTitle },
    grid: { display: false },
    ...(timeZoom && { beforeFit: trimLastTick }),
    ticks: {
      callback: function (
        this: { getLabelForValue: (value: number) => string },
        value: number | string,
        index: number,
        ticks: { value: number }[],
      ) {
        const tick = ticks[index];
        return categoryTickText(
          this.getLabelForValue(
            tick === undefined ? Number(value) : tick.value,
          ),
        );
      },
      ...(timeZoom && { align: "start" as const }),
      minRotation: 0,
      maxRotation: 0,
      autoSkipPadding: autoSkipPadding(spec),
      ...(spec.fast === true && { sampleSize: 50 }),
    },
    stacked: spec.stacked,
    offset: spec.kind === "bar",
  };
  return spec.xType === "time"
    ? {
        ...common,
        type: "timestack",
        timestack: {
          left_floating_tick_thres: false,
          tooltip_format: { ...DATE_TIME_OPTIONS },
        },
      }
    : { ...common, type: "category" };
}

// Imperative updates of a live chart (legacy `updateChart`, theme/height/
// begin-at-zero handlers), outside components: Chart.js mutates in place.

/** Undoes zoom and pan (legacy `resetZoom`). */
export function resetChartZoom(chart: Chart<ChartKind>): void {
  chart.resetZoom("zoom");
  const zoomOptions = chart.options.plugins?.zoom;
  if (zoomOptions !== undefined) zoomOptions.limits = { ...ORIGINAL_LIMITS };
}

export function replaceChartContent(
  chart: Chart<ChartKind>,
  content: ChartContent,
): void {
  chart.setActiveElements([]);
  chart.data = chartData(content);
  chart.update();
}

/**
 * Applies changed settings and theme; the caller updates the chart. True if
 * begin-at-zero changed (legacy then resets the zoom).
 */
export function applyChartEnvironment(
  chart: Chart<ChartKind>,
  environment: ChartEnvironment,
): boolean {
  chart.options.aspectRatio = environment.aspectRatio;
  const tooltipOptions = chart.options.plugins?.tooltip;
  if (tooltipOptions !== undefined)
    tooltipOptions.position = environment.tooltipPosition;
  setCursorTheme(chart, environment.theme);
  const y = chart.options.scales?.["y"];
  if (y === undefined || !("beginAtZero" in y)) return false;
  y.min = environment.yRange?.min;
  y.max = environment.yRange?.max;
  y.reverse = environment.yReversed;
  const gridColor = CHART_GRID_COLOR[environment.theme.name];
  y.grid = { ...y.grid, color: gridColor, display: environment.yGrid };
  y.border = { ...y.border, color: gridColor };
  if (y.beginAtZero === environment.beginAtZero) return false;
  y.beginAtZero = environment.beginAtZero;
  return true;
}
