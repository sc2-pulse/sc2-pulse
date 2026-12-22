import type { Chart as ChartJs, TooltipModel } from "chart.js";
import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { getLanguage } from "../../core/browser/environment";
import { CHART_ASPECT_RATIOS } from "../../core/charts/chartSize";
import {
  chartDatasets,
  type ChartKind,
  type ChartTable,
  type LineStyle,
} from "../../core/charts/datasets";
import { createFormats } from "../../core/domain/format";
import {
  CHART_BEGIN_AT_ZERO,
  CHART_HEIGHT_GROUP,
  CHART_TOOLTIP_POSITION,
  CHART_TOOLTIP_X_ALIGN,
  CHART_TOOLTIP_Y_ALIGN,
} from "../../core/settings/keys";
import { classNames } from "../classNames";
import { useRadioGroupSetting, useSetting } from "../settings";
import { useResolvedTheme } from "../theme";
import { useHasSize } from "../useHasSize";
import { useIsTouchDevice } from "../useIsTouchDevice";
import {
  chartConfiguration,
  applyChartEnvironment,
  replaceChartContent,
  resetChartZoom,
  ZOOM_MODIFIER_KEY,
  type ChartAnnotations,
  type ChartContent,
  type ChartEnvironment,
  type ChartSpec,
  type ChartYRange,
} from "./chartConfig";
import {
  ChartTooltip,
  type ChartPoint,
  type ChartTooltipLayout,
  type ChartTooltipState,
} from "./ChartTooltip";
import { setCursorTheme } from "./cursorPlugin";
import { loadChartJs, preloadChartJs } from "./loadChartJs";

/** A tooltip with its own content (legacy `additionalDataGetter`). */
export interface CustomChartTooltip {
  readonly layout: ChartTooltipLayout;
  readonly render: (state: ChartTooltipState) => ReactNode;
}

export interface ChartProps {
  /** Element ids derive from it, like legacy `chartjs(name)`. */
  id: string;
  spec: ChartSpec;
  /**
   * Null: no data to chart (a failed request). The canvas stays undrawn, like
   * legacy charts of tables that never got data.
   */
  table: ChartTable<number | string> | null;
  /** Extra classes of the chart container. */
  containerClassName?: string | undefined;
  /** A fixed y axis range; the data range by default. */
  yRange?: ChartYRange | undefined;
  /** Overrides the "begin at zero" setting (legacy zoom checkboxes). */
  beginAtZero?: boolean | undefined;
  yReversed?: boolean | undefined;
  /** Horizontal grid lines; shown by default. */
  yGrid?: boolean | undefined;
  lineStyle?: LineStyle | undefined;
  /** Recreated on every update; a new function updates the chart. */
  annotations?: ChartAnnotations | undefined;
  tooltip?: CustomChartTooltip | undefined;
  /** The points under the cursor, null when the tooltip hides. */
  onHoverPoints?: ((points: readonly ChartPoint[] | null) => void) | undefined;
}

const ZOOM_HINT = `${ZOOM_MODIFIER_KEY}+mouse wheel/${ZOOM_MODIFIER_KEY}+mouse drag to zoom, mouse drag to pan`;
// Legacy `fragments/section :: chartjs` plus ChartUtil: owns the Chart.js
// instance (created once the container is visible, plan §6.6), follows the
// chart settings and the theme, and renders the zoom control and tooltip.
export function Chart({
  id,
  spec,
  table,
  containerClassName,
  yRange,
  beginAtZero: beginAtZeroOverride,
  yReversed = false,
  yGrid = true,
  lineStyle,
  annotations,
  tooltip: customTooltip,
  onHoverPoints,
}: ChartProps) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<ChartJs<ChartKind> | null>(null);
  const zoomModifierDownRef = useRef(false);
  const zoomedRef = useRef(false);
  const visible = useHasSize(containerRef);
  const touch = useIsTouchDevice();
  const zoom = touch ? null : spec.zoom;

  const theme = useResolvedTheme();
  const [height] = useRadioGroupSetting(CHART_HEIGHT_GROUP);
  const beginAtZeroSetting = useSetting(CHART_BEGIN_AT_ZERO);
  const beginAtZero = beginAtZeroOverride ?? beginAtZeroSetting;
  const tooltipPosition = useSetting(CHART_TOOLTIP_POSITION);
  const xAlign = useSetting(CHART_TOOLTIP_X_ALIGN);
  const yAlign = useSetting(CHART_TOOLTIP_Y_ALIGN);
  const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const formats = useMemo(() => createFormats({ locale: getLanguage() }), []);
  const yMin = yRange?.min;
  const yMax = yRange?.max;
  const environment: ChartEnvironment = useMemo(
    () => ({
      theme,
      yRange:
        yMin === undefined || yMax === undefined
          ? null
          : { min: yMin, max: yMax },
      aspectRatio: CHART_ASPECT_RATIOS[height],
      beginAtZero,
      yReversed,
      yGrid,
      tooltipPosition,
      numberFormat: formats.number,
      decimalFormat: formats.decimal,
    }),
    [
      theme,
      yMin,
      yMax,
      height,
      beginAtZero,
      yReversed,
      yGrid,
      tooltipPosition,
      formats,
    ],
  );
  const content: ChartContent | null = useMemo(
    () =>
      table === null
        ? null
        : {
            labels: table.rowHeaders,
            // Only datasets without a named color get random ones.
            datasets: chartDatasets(table, spec.kind, Math.random, lineStyle),
          },
    [table, spec.kind, lineStyle],
  );
  const tooltipSettings = useMemo(
    () => ({ mode: tooltipPosition, xAlign, yAlign }),
    [tooltipPosition, xAlign, yAlign],
  );

  const resetZoom = (chart: ChartJs<ChartKind>) => {
    if (!zoomedRef.current) return;
    resetChartZoom(chart);
    zoomedRef.current = false;
    setZoomed(false);
  };

  const onExternalTooltip = useEffectEvent(
    (context: { chart: ChartJs; tooltip: TooltipModel<ChartKind> }) => {
      const state = tooltipState(
        context.chart,
        context.tooltip,
        zoomModifierDownRef.current,
      );
      setTooltip(state);
      onHoverPoints?.(state?.rows ?? null);
    },
  );
  const annotationsRef = useRef(annotations);
  const hasAnnotations = annotations !== undefined;
  const onZoom = useEffectEvent(() => {
    zoomedRef.current = true;
    setTooltip(null);
    setZoomed(true);
  });
  // Null without data: the canvas stays undrawn.
  const createChart = useEffectEvent(
    (ChartClass: typeof ChartJs, target: HTMLCanvasElement) => {
      if (content === null) return null;
      const chart = new ChartClass(
        target,
        chartConfiguration({ ...spec, zoom }, content, environment, {
          externalTooltip: (context) => {
            onExternalTooltip(context);
          },
          onZoom: () => {
            onZoom();
          },
          onPanStart: (event) => event.srcEvent?.ctrlKey !== true,
          annotations: hasAnnotations
            ? (chart) => annotationsRef.current?.(chart) ?? {}
            : undefined,
        }),
      );
      setCursorTheme(chart, environment.theme);
      return chart;
    },
  );
  const applyContent = useEffectEvent((newContent: ChartContent | null) => {
    const chart = chartRef.current;
    if (chart === null || newContent === null) return;
    resetZoom(chart);
    replaceChartContent(chart, newContent);
  });
  const applyEnvironment = useEffectEvent(
    (newEnvironment: ChartEnvironment) => {
      const chart = chartRef.current;
      if (chart === null) return;
      if (applyChartEnvironment(chart, newEnvironment)) resetZoom(chart);
      chart.update();
    },
  );

  // Along with the chart's data, not after it.
  useEffect(() => {
    if (visible) preloadChartJs();
  }, [visible]);

  const hasData = content !== null;
  useEffect(() => {
    if (!visible || canvas === null || !hasData) return;
    let cancelled = false;
    void loadChartJs().then((ChartClass) => {
      if (!cancelled) chartRef.current = createChart(ChartClass, canvas);
    });
    return () => {
      cancelled = true;
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [visible, canvas, hasData]);

  useEffect(() => {
    applyContent(content);
  }, [content]);

  useEffect(() => {
    applyEnvironment(environment);
  }, [environment]);

  useEffect(() => {
    annotationsRef.current = annotations;
    chartRef.current?.update();
  }, [annotations]);

  const onCanvasInteraction = (event: MouseEvent) => {
    zoomModifierDownRef.current = event.ctrlKey;
    if (event.ctrlKey) setTooltip(null);
  };

  return (
    <div className="container-chart-outer">
      <div className="container-chart-components">
        {zoom !== null && (
          <button
            id={`chart-zoom-ctl-${id}`}
            type="button"
            className={classNames(
              "btn btn-outline-info chart-zoom-ctl",
              zoomed && "active",
            )}
            onClick={() => {
              const chart = chartRef.current;
              if (chart !== null) resetZoom(chart);
            }}
          >
            {zoomed ? "Reset zoom/pan" : ZOOM_HINT}
          </button>
        )}
      </div>
      <div
        ref={containerRef}
        id={`${id}-chart-container`}
        className={classNames("container-chart", containerClassName)}
      >
        <canvas
          ref={setCanvas}
          id={`${id}-chart`}
          className="c-chart"
          onMouseMove={onCanvasInteraction}
          onClick={onCanvasInteraction}
          onMouseLeave={() => {
            zoomModifierDownRef.current = false;
          }}
        />
        {tooltip !== null && canvas !== null && (
          <ChartTooltip
            id={`chartjs-tooltip-${id}`}
            state={tooltip}
            canvas={canvas}
            settings={tooltipSettings}
            {...(customTooltip !== undefined && {
              layout: customTooltip.layout,
              children: customTooltip.render(tooltip),
            })}
          />
        )}
      </div>
    </div>
  );
}

function tooltipState(
  chart: ChartJs,
  model: TooltipModel<ChartKind>,
  zoomModifierDown: boolean,
): ChartTooltipState | null {
  if (model.opacity === 0 || zoomModifierDown) return null;
  const { width, height } = chart.canvas.getBoundingClientRect();
  if (
    model.caretX < 0 ||
    model.caretX > width ||
    model.caretY < 0 ||
    model.caretY > height
  )
    return null;
  return {
    title: model.title.join(" "),
    caretX: model.caretX,
    caretY: model.caretY,
    rows: model.body.map((body, index) => {
      const colors = model.labelColors[index];
      const point = model.dataPoints[index];
      const [label = "", ...values] = body.lines;
      return {
        color:
          cssColor(colors?.borderColor) ??
          cssColor(colors?.backgroundColor) ??
          "",
        label,
        values,
        datasetIndex: point?.datasetIndex ?? index,
        dataIndex: point?.dataIndex ?? 0,
      };
    }),
  };
}

/** Legacy legend colors: border color, else background; never patterns. */
function cssColor(color: unknown): string | undefined {
  return typeof color === "string" ? color : undefined;
}
