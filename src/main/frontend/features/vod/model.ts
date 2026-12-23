// The VOD search (legacy VODUtil.js): ladder matches with Twitch VODs.

import { z } from "zod";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import { RACE } from "../../core/domain/enums";
import { parseUrlParams } from "../../core/domain/urlParams";
import type { VodMatchesQuery } from "../../core/queries/matches";

type Race = NonNullable<VodMatchesQuery["race"]>;

/** A VOD search; null filters are not applied. Durations are in minutes. */
export interface VodSearchParams {
  readonly race: Race | null;
  readonly raceVersus: Race | null;
  readonly ratingMin: number | null;
  readonly ratingMax: number | null;
  readonly durationMin: number | null;
  readonly durationMax: number | null;
  readonly mapId: number | null;
  readonly includeSubOnly: boolean;
}

const RACES = Object.values(RACE).map((race) => race.fullName);

/** HTML's valid floating-point number: what number inputs submit. */
const NUMBER_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;

/** A number input: empty (no filter) or an integer from 0 to `max`. */
function numberInput(max: number) {
  return z
    .string()
    .refine((value) => {
      if (value === "") return true;
      if (!NUMBER_PATTERN.test(value)) return false;
      const number = Number(value);
      return Number.isInteger(number) && number >= 0 && number <= max;
    })
    .transform((value) => (value === "" ? null : Number(value)))
    .optional();
}

/** Labels of the ranges, as in their legacy error messages. */
const RANGES = [
  { prefix: "rating", label: "MMR" },
  { prefix: "duration", label: "Duration(minutes)" },
] as const;

/**
 * The form's fields and `?type=vod-search` links: one schema (links and the
 * form must agree). Legacy links carry every field, empty ones too.
 */
const SCHEMA = z
  .object({
    race: z.enum(["", ...RACES]).optional(),
    raceVersus: z.enum(["", ...RACES]).optional(),
    ratingMin: numberInput(SERVER_CONSTANTS.teamRatingMax),
    ratingMax: numberInput(SERVER_CONSTANTS.teamRatingMax),
    durationMin: numberInput(SERVER_CONSTANTS.matchDurationMax),
    durationMax: numberInput(SERVER_CONSTANTS.matchDurationMax),
    mapId: z
      .string()
      .regex(/^\d*$/)
      .transform((value) => (value === "" ? null : Number(value)))
      .optional(),
    /** The checkbox's value; left out when unchecked. */
    includeSubOnly: z.literal("true").optional(),
  })
  .superRefine((params, context) => {
    for (const { prefix } of RANGES) {
      const min = params[`${prefix}Min`];
      const max = params[`${prefix}Max`];
      if (min != null && max != null && max < min)
        context.addIssue({
          code: "custom",
          message: "max below min",
          path: [`${prefix}Max`],
        });
    }
  });

function emptyToNull<T extends string>(value: T | "" | undefined): T | null {
  return value === undefined || value === "" ? null : value;
}

/**
 * The search of the form's fields or a `?type=vod-search` link.
 *
 * @throws InvalidUrlParamsError for invalid values, e.g. `race=XX`
 */
export function parseVodSearchParams(search: URLSearchParams): VodSearchParams {
  const params = parseUrlParams(SCHEMA, search);
  return {
    race: emptyToNull(params.race),
    raceVersus: emptyToNull(params.raceVersus),
    ratingMin: params.ratingMin ?? null,
    ratingMax: params.ratingMax ?? null,
    durationMin: params.durationMin ?? null,
    durationMax: params.durationMax ?? null,
    mapId: params.mapId ?? null,
    includeSubOnly: params.includeSubOnly === "true",
  };
}

export type VodSearchField = keyof typeof SCHEMA.shape;
/**
 * The form's fields as typed; empty: not set. The sub-only checkbox is "true"
 * if checked.
 */
export type VodSearchFields = Readonly<Record<VodSearchField, string>>;

/** The form's fields of a search; without one, the default search's. */
export function vodSearchFields(
  params: VodSearchParams | null,
): VodSearchFields {
  const filters = new Map(params === null ? [] : appliedFilters(params));
  const field = (name: VodSearchField) => filters.get(name) ?? "";
  return {
    race: field("race"),
    raceVersus: field("raceVersus"),
    ratingMin: field("ratingMin"),
    ratingMax: field("ratingMax"),
    durationMin: field("durationMin"),
    durationMax: field("durationMax"),
    mapId: field("mapId"),
    includeSubOnly: field("includeSubOnly"),
  };
}

/**
 * The search of the submitted form.
 *
 * @throws InvalidUrlParamsError
 */
export function submittedVodSearch(fields: VodSearchFields): VodSearchParams {
  return parseVodSearchParams(
    new URLSearchParams(
      Object.entries(fields).filter(([, value]) => value !== ""),
    ),
  );
}

/**
 * Legacy `FormUtil.getFormErrors`: every max must be at least its min; the
 * form shows them without a request.
 */
export function vodSearchRangeErrors(fields: VodSearchFields): string {
  return RANGES.flatMap(({ prefix, label }) => {
    const min = fields[`${prefix}Min`];
    const max = fields[`${prefix}Max`];
    if (min === "" || max === "") return [];
    if (Number.parseFloat(max) >= Number.parseFloat(min)) return [];
    return [`${label} Max must be greater than or equal to ${label} Min`];
  }).join(". ");
}

/** The applied filters as URL/form values (durations in minutes). */
function appliedFilters(params: VodSearchParams): [string, string][] {
  const filters: [string, string][] = [];
  if (params.race !== null) filters.push(["race", params.race]);
  if (params.raceVersus !== null)
    filters.push(["raceVersus", params.raceVersus]);
  for (const name of [
    "ratingMin",
    "ratingMax",
    "durationMin",
    "durationMax",
    "mapId",
  ] as const) {
    const value = params[name];
    if (value !== null) filters.push([name, String(value)]);
  }
  if (params.includeSubOnly) filters.push(["includeSubOnly", "true"]);
  return filters;
}

/**
 * The request of a search page: the applied filters, durations in seconds
 * (the form's are minutes), the page's cursor.
 */
export function vodMatchesRequest(
  params: VodSearchParams,
  after: string | null,
): VodMatchesQuery {
  const query: VodMatchesQuery = {};
  if (params.race !== null) query.race = params.race;
  if (params.raceVersus !== null) query.raceVersus = params.raceVersus;
  if (params.ratingMin !== null) query.ratingMin = params.ratingMin;
  if (params.ratingMax !== null) query.ratingMax = params.ratingMax;
  if (params.durationMin !== null) query.durationMin = params.durationMin * 60;
  if (params.durationMax !== null) query.durationMax = params.durationMax * 60;
  if (params.mapId !== null) query.mapId = params.mapId;
  if (params.includeSubOnly) query.includeSubOnly = true;
  if (after !== null) query.after = after;
  return query;
}

/** The URL params of a search: its applied filters. */
export function vodSearchUrlParams(params: VodSearchParams): URLSearchParams {
  return new URLSearchParams(appliedFilters(params));
}

/** The VOD search route's parameter names. */
export const VOD_SEARCH_URL_PARAMS: readonly string[] = Object.keys(
  SCHEMA.shape,
);

/**
 * The VOD search route's URL in canonical form; empty for the default search.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalVodSearch(search: URLSearchParams): URLSearchParams {
  return vodSearchUrlParams(parseVodSearchParams(search));
}
