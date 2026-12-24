// Chart tables of the stats tabs.

import { chartTable, type ChartTable } from "../../../core/charts/datasets";

/** Row label → column header → value; null is a gap. */
export type ColRowData = Map<string, Map<string, number | null>>;

/** The default header order. */
export function compareFirstCharacterDescending(a: string, b: string): number {
  return b.charAt(0).localeCompare(a.charAt(0));
}

export function orderComparator(
  order: (header: string) => number,
): (a: string, b: string) => number {
  return (a, b) => order(a) - order(b);
}

/** NaN becomes a gap. */
export function colRowTable(
  data: ColRowData,
  compareHeaders: (
    a: string,
    b: string,
  ) => number = compareFirstCharacterDescending,
): ChartTable<string> {
  const rows = new Map<string, Map<string, number | null>>();
  for (const [row, values] of data) {
    const cleaned = new Map<string, number | null>();
    for (const [header, value] of values)
      cleaned.set(header, value === null || Number.isNaN(value) ? null : value);
    rows.set(row, cleaned);
  }
  return chartTable(rows, compareHeaders);
}
