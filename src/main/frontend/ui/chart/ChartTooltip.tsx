import { useLayoutEffect, useRef } from "react";
import {
  tooltipPlacement,
  type TooltipPositionMode,
  type TooltipXAlign,
  type TooltipYAlign,
} from "../../core/charts/tooltipPlacement";
import { REGION_FLAG_URLS } from "../regionFlags";

export interface ChartTooltipRow {
  readonly color: string;
  /** Dataset label; region names show their flag. */
  readonly label: string;
  readonly values: readonly string[];
}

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
}

const FLAG_SIZE_PX = 16;

// Legacy ChartUtil HTML tooltip (`createHtmlTooltip`, horizontal layout): a
// table row per dataset with its color, label and value.
export function ChartTooltip({
  id,
  state,
  canvas,
  settings,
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
      data-layout="horizontal"
      style={{ position: "absolute", pointerEvents: "none", opacity: 0 }}
    >
      <h2>{state.title}</h2>
      <div className="d-flex">
        <div className="d-inline-block flex-grow-1">
          <table className="table table-sm tooltip-table-0">
            <thead />
            <tbody>
              {state.rows.map((row) => (
                <tr key={row.label}>
                  <td>
                    <div
                      className="legend-color"
                      style={{ backgroundColor: row.color }}
                    />
                  </td>
                  <RowLabel label={row.label} />
                  {row.values.map((value, index) => (
                    <td key={index}>{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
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
