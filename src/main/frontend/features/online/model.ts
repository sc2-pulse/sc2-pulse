// Online tab logic ported from legacy SeasonUtil (`enhanceSeasonStateForm`,
// `updateSeasonStateViewPart`).

import { DateTime } from "luxon";
import { chartTable, type ChartTable } from "../../core/charts/datasets";
import { REGION } from "../../core/domain/enums";
import { enumOfFullName } from "../../core/domain/enumUtil";
import type {
  LadderSeasonState,
  SeasonStatePeriod,
} from "../../core/queries/seasonState";

export const ONLINE_PERIODS: readonly {
  readonly value: SeasonStatePeriod;
  readonly label: string;
}[] = [
  { value: "DAY", label: "Day" },
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
];
export const DEFAULT_ONLINE_PERIOD: SeasonStatePeriod = "WEEK";

export interface OnlineParams {
  /** Exclusive period end, epoch milliseconds. */
  readonly to: number;
  readonly period: SeasonStatePeriod;
}

/** `?type=online&to=…&period=…`, null if it isn't a valid online URL. */
export function parseOnlineParams(
  search: URLSearchParams,
): OnlineParams | null {
  const to = Number(search.get("to"));
  const period = ONLINE_PERIODS.find((p) => p.value === search.get("period"));
  if (!Number.isSafeInteger(to) || period === undefined) return null;
  return { to, period: period.value };
}

/** Legacy URL parameter order: the form fields, then the type. */
export function onlineSearchParams(params: OnlineParams): URLSearchParams {
  return new URLSearchParams([
    ["to", String(params.to)],
    ["period", params.period],
    ["type", "online"],
  ]);
}

/**
 * The API's exclusive "to" for the inclusive date the user picks: the next
 * local midnight. Deviation: legacy computed it from the UTC midnight of the
 * date, so in negative UTC offsets it excluded the picked day.
 */
export function exclusiveEnd(isoDate: string): number {
  return DateTime.fromISO(isoDate).plus({ days: 1 }).toMillis();
}

/** The inverse of {@link exclusiveEnd}: the date the form shows. */
export function inclusiveDate(to: number): string {
  return DateTime.fromMillis(to).minus({ days: 1 }).toISODate() ?? "";
}

type CountField = "playerCount" | "gamesPlayed";

/** One dataset per region (legacy order), one row per period start. */
export function onlineChartTable(
  states: readonly LadderSeasonState[],
  field: CountField,
): ChartTable<number> {
  const rows = new Map<number, Map<string, number | null>>();
  for (const { season, seasonState } of states) {
    const periodStart = DateTime.fromISO(seasonState.periodStart).toMillis();
    let row = rows.get(periodStart);
    if (row === undefined) {
      row = new Map();
      rows.set(periodStart, row);
    }
    const value = seasonState[field] ?? null;
    // Counters reset when players leave their division: negative deltas show as 0.
    row.set(
      enumOfFullName(season.region, REGION).name,
      value === null ? null : Math.max(value, 0),
    );
  }
  return chartTable(rows, compareRegionNames);
}

const REGION_ORDER = new Map<string, number>(
  Object.values(REGION).map((region) => [region.name, region.order]),
);

function compareRegionNames(a: string, b: string): number {
  return (REGION_ORDER.get(a) ?? 0) - (REGION_ORDER.get(b) ?? 0);
}
