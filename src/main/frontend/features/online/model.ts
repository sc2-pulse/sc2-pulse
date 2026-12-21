// Online tab logic ported from legacy SeasonUtil (`enhanceSeasonStateForm`,
// `updateSeasonStateViewPart`).

import { DateTime } from "luxon";
import { z } from "zod";
import { chartTable, type ChartTable } from "../../core/charts/datasets";
import { REGION } from "../../core/domain/enums";
import { enumOfFullName } from "../../core/domain/enumUtil";
import { integerParam, parseUrlParams } from "../../core/domain/urlParams";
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

const PERIOD_PARAM = z.enum(ONLINE_PERIODS.map((period) => period.value));
const ONLINE_URL_SCHEMA = z.object({ to: integerParam, period: PERIOD_PARAM });
/** The form's `to` is the inclusive last day, `yyyy-MM-dd`. */
const ONLINE_FORM_SCHEMA = z.object({ to: z.iso.date(), period: PERIOD_PARAM });

/**
 * The period of a `?type=online&to=…&period=…` URL.
 *
 * @throws InvalidUrlParamsError
 */
export function parseOnlineParams(search: URLSearchParams): OnlineParams {
  return parseUrlParams(ONLINE_URL_SCHEMA, search);
}

/**
 * The period of the submitted form fields.
 *
 * @throws InvalidUrlParamsError
 */
export function parseOnlineForm(fields: URLSearchParams): OnlineParams {
  const { to, period } = parseUrlParams(ONLINE_FORM_SCHEMA, fields);
  return { to: exclusiveEnd(to), period };
}

/** The route's parameters, in the form's order. */
export function onlineSearchParams(params: OnlineParams): URLSearchParams {
  return new URLSearchParams([
    ["to", String(params.to)],
    ["period", params.period],
  ]);
}

/** The online route's parameter names. */
export const ONLINE_URL_PARAMS: readonly string[] = Object.keys(
  ONLINE_URL_SCHEMA.shape,
);

/**
 * The online route's URL in canonical form; empty for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalOnlineSearch(
  search: URLSearchParams,
): URLSearchParams {
  return search.has("to") || search.has("period")
    ? onlineSearchParams(parseOnlineParams(search))
    : new URLSearchParams();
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
