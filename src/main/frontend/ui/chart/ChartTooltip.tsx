import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  tooltipPlacement,
  type TooltipPositionMode,
  type TooltipXAlign,
  type TooltipYAlign,
} from "../../core/charts/tooltipPlacement";
import { REGION_FLAG_URLS } from "../regionFlags";

/** A chart point: dataset and label index. */
export interface ChartPoint {
  readonly datasetIndex: number;
  readonly dataIndex: number;
}

export interface ChartTooltipRow extends ChartPoint {
  readonly color: string;
  /** Dataset label; region names show their flag. */
  readonly label: string;
  readonly values: readonly string[];
}

/** Legacy `data-layout`: a row per dataset, or a column per dataset. */
export type ChartTooltipLayout = "horizontal" | "vertical";

export interface ChartTooltipState {
  readonly title: string;
  readonly rows: readonly ChartTooltipRow[];
  readonly caretX: number;
  readonly caretY: number;
}

export interface ChartTooltipPlacementSettings {
  readonly mode: TooltipPositionMode;
  readonly xAlign: TooltipXAlign;
  readonly yAlign: TooltipYAlign;
}

export interface ChartTooltipProps {
  id: string;
  state: ChartTooltipState;
  canvas: HTMLCanvasElement;
  settings: ChartTooltipPlacementSettings;
  layout?: ChartTooltipLayout;
  /** Replaces the default table (dataset color, label and value rows). */
  children?: ReactNode;
}

const FLAG_SIZE_PX = 16;

// Legacy ChartUtil HTML tooltip (`createHtmlTooltip`, horizontal layout): a
// table row per dataset with its color, label and value.
export function ChartTooltip({
  id,
  state,
  canvas,
  settings,
  layout = "horizontal",
  children,
}: ChartTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Placement needs the rendered size.
  useLayoutEffect(() => {
    const element = ref.current;
    if (element === null) return;
    const { width, height } = element.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    const [left, top] = tooltipPlacement({
      ...settings,
      caretX: state.caretX,
      caretY: state.caretY,
      width,
      height,
      canvasWidth: canvasRect.width,
      canvasHeight: canvasRect.height,
      canvasLeft: canvas.offsetLeft,
      canvasTop: canvas.offsetTop,
      space: Number.parseFloat(
        getComputedStyle(element.ownerDocument.documentElement).fontSize,
      ),
    });
    element.style.left = `${String(left)}px`;
    element.style.top = `${String(top)}px`;
    element.style.opacity = "1";
  }, [state, canvas, settings]);

  return (
    <div
      ref={ref}
      id={id}
      className="chartjs-tooltip"
      data-layout={layout}
      style={{ position: "absolute", pointerEvents: "none", opacity: 0 }}
    >
      <h2>{state.title}</h2>
      <div className="d-flex">
        <div className="d-inline-block flex-grow-1">
          <table className="table table-sm tooltip-table-0">
            {children ?? (
              <>
                <thead />
                <tbody>
                  {state.rows.map((row) => (
                    <tr key={row.label}>
                      <td>
                        <LegendColor color={row.color} />
                      </td>
                      <RowLabel label={row.label} />
                      {row.values.map((value, index) => (
                        <td key={index}>{value}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}

export function LegendColor({ color }: { color: string }) {
  return <div className="legend-color" style={{ backgroundColor: color }} />;
}

function RowLabel({ label }: { label: string }) {
  const flag = REGION_FLAG_URLS.get(label);
  if (flag === undefined) return <td>{label}</td>;
  return (
    <td className="text-center">
      <img
        src={flag}
        alt={label}
        title={label}
        className="icon-chart table-image table-image-long"
        width={FLAG_SIZE_PX}
        height={FLAG_SIZE_PX}
      />
    </td>
  );
}
