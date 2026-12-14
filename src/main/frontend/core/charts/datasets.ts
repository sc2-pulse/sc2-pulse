// Chart data ported from legacy ChartUtil (`collectChartJSData`,
// `decorateChartData`) and TableUtil (`updateVirtualColRowTable`), without
// the hidden tables legacy collected it from. Plain types: core/ doesn't
// import Chart.js (plan §6.1), ui/chart maps these to Chart.js datasets.

import { changeFullRgbaAlpha } from "../theme/colors";
import { chartColor } from "../theme/chartColors";

export type ChartKind = "bar" | "line";

/** Legacy "table data": one column (dataset) per header, one row per label. */
export interface ChartTable<L extends number | string> {
  /** Dataset labels; lowercase, they also name the dataset colors. */
  readonly headers: readonly string[];
  /** x values: epoch milliseconds for time axes, otherwise category labels. */
  readonly rowHeaders: readonly L[];
  /** values[header][row]; null is a gap. */
  readonly values: readonly (readonly (number | null)[])[];
  /** Color names by header (legacy `customColors`); the headers by default. */
  readonly colors?: readonly string[];
}

export interface BorderWidth {
  readonly top: number;
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export interface ChartDataset {
  readonly label: string;
  readonly data: readonly (number | null)[];
  /** Datasets without non-zero values start hidden (legend toggles them). */
  readonly hidden: boolean;
  readonly backgroundColor: string;
  readonly borderColor: string;
  readonly borderWidth: number | BorderWidth;
  readonly pointRadius?: number;
  readonly pointBackgroundColor?: string;
}

export const LINE_BORDER_WIDTH = 2;
const BAR_BORDER_WIDTH: BorderWidth = Object.freeze({
  top: 1,
  left: 0,
  right: 0,
  bottom: 0,
});
const BAR_ALPHA = 0.7;

/** Legacy `Util.hasNonZeroValues`. */
export function hasNonZeroValues(values: readonly (number | null)[]): boolean {
  return values.some((value) => value !== null && value !== 0);
}

/**
 * Rows keyed by x value, columns by header, like legacy
 * `updateVirtualColRowTable`: headers sorted by `compareHeaders`, rows in key
 * insertion order, missing cells null.
 */
export function chartTable<L extends number | string>(
  rows: ReadonlyMap<L, ReadonlyMap<string, number | null>>,
  compareHeaders: (a: string, b: string) => number,
): ChartTable<L> {
  const headers = [
    ...new Set([...rows.values()].flatMap((row) => [...row.keys()])),
  ].sort(compareHeaders);
  return {
    headers,
    rowHeaders: [...rows.keys()],
    values: headers.map((header) =>
      [...rows.values()].map((row) => row.get(header) ?? null),
    ),
  };
}

/** Legacy `data-chart-performance="fast"` line width and point radius. */
export const THIN_LINE_BORDER_WIDTH = 1.25;
export const THICK_LINE_BORDER_WIDTH = 3;

export interface LineStyle {
  readonly borderWidth: number;
  readonly pointRadius: number;
}

const DEFAULT_LINE_STYLE: LineStyle = Object.freeze({
  borderWidth: LINE_BORDER_WIDTH,
  pointRadius: 0.01,
});

export function chartDatasets(
  table: ChartTable<number | string>,
  kind: ChartKind,
  random: () => number,
  lineStyle: LineStyle = DEFAULT_LINE_STYLE,
): ChartDataset[] {
  return table.headers.map((header, index) => {
    const data = table.values[index] ?? [];
    const color = chartColor(table.colors?.[index] ?? header, index, random);
    const common = { label: header, data, hidden: !hasNonZeroValues(data) };
    return kind === "line"
      ? {
          ...common,
          borderWidth: lineStyle.borderWidth,
          pointRadius: lineStyle.pointRadius,
          borderColor: color,
          pointBackgroundColor: color,
          backgroundColor: "rgba(0, 0, 0, 0)",
        }
      : {
          ...common,
          backgroundColor: changeFullRgbaAlpha(color, BAR_ALPHA),
          borderColor: color,
          borderWidth: BAR_BORDER_WIDTH,
        };
  });
}
