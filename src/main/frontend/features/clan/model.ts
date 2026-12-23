import { z } from "zod";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import { Cursor } from "../../core/domain/cursor";
import {
  CLAN_CURSOR,
  NAVIGATION_DIRECTION,
  SORTING_ORDER,
} from "../../core/domain/enums";
import type { PageParams } from "../../core/domain/pagination";
import { SortParameter } from "../../core/domain/sortParameter";
import {
  InvalidUrlParamsError,
  normalizeDecimal,
  parseUrlParams,
} from "../../core/domain/urlParams";
import type { Clan, ClanCursorQuery, ClanSort } from "../../core/queries/clans";

/** A clan search as legacy keeps it in the URL. */
export interface ClanSearchParams {
  /** The submitted form fields, URL-encoded in form order. */
  readonly formParams: string;
  readonly sort: SortParameter;
  /** The page; null for the first one. */
  readonly cursor: Cursor | null;
}

export const DEFAULT_CLAN_SORT = new SortParameter(
  CLAN_CURSOR.ACTIVE_MEMBERS.field,
  SORTING_ORDER.DESC,
);

/** Stats filters of the form: `<prefix>Min`/`<prefix>Max` request params. */
export const CLAN_SEARCH_FILTER_PREFIXES = [
  "activeMembers",
  "avgRating",
  "gamesPerActiveMemberPerDay",
] as const;
export type ClanSearchFilterPrefix =
  (typeof CLAN_SEARCH_FILTER_PREFIXES)[number];

const FILTER_PARAMS = CLAN_SEARCH_FILTER_PREFIXES.flatMap(
  (prefix) => [`${prefix}Min`, `${prefix}Max`] as const,
);
const SORTS = Object.values(CLAN_CURSOR).flatMap((cursor) => [
  cursor.field,
  SortParameter.DESC_PREFIX + cursor.field,
]);

function isClanSort(value: string): value is ClanSort {
  return SORTS.includes(value);
}

/** HTML's valid floating-point number: what number inputs submit. */
const NUMBER_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;

/** A stats filter: empty (no filter) or a number in the server's range. */
function filterSchema(integer: boolean) {
  return z
    .string()
    .refine((value) => {
      if (value === "") return true;
      if (!NUMBER_PATTERN.test(value)) return false;
      const number = Number(value);
      return (
        number >= SERVER_CONSTANTS.clanMinAdditionalCursorFilter &&
        number <= SERVER_CONSTANTS.clanMaxAdditionalCursorFilter &&
        (!integer || Number.isInteger(number))
      );
    })
    .transform((value) => (value === "" ? null : Number(value)))
    .optional();
}

const FORM_SHAPE = {
  activeMembersMin: filterSchema(true),
  activeMembersMax: filterSchema(true),
  avgRatingMin: filterSchema(true),
  avgRatingMax: filterSchema(true),
  gamesPerActiveMemberPerDayMin: filterSchema(false),
  gamesPerActiveMemberPerDayMax: filterSchema(false),
  /** Empty for all regions. */
  region: z.enum(["", "US", "EU", "KR", "CN"]).optional(),
  tagOrName: z.string().optional(),
};
const FORM_PARAM_NAMES = Object.keys(FORM_SHAPE);

/** Every max must be at least its min. */
function checkRanges(
  form: z.output<z.ZodObject<typeof FORM_SHAPE>>,
  context: z.RefinementCtx,
): void {
  for (const prefix of CLAN_SEARCH_FILTER_PREFIXES) {
    const min = form[`${prefix}Min`];
    const max = form[`${prefix}Max`];
    if (min != null && max != null && max < min)
      context.addIssue({
        code: "custom",
        message: "max below min",
        path: [`${prefix}Max`],
      });
  }
}

const FORM_SCHEMA = z.object(FORM_SHAPE).superRefine(checkRanges);
const URL_PARAM_NAMES = new Set([
  ...FORM_PARAM_NAMES,
  "sort",
  "before",
  "after",
]);

/** `?type=clan-search` links: the form's fields, the sort and the page. */
const URL_SCHEMA = z
  .object({
    ...FORM_SHAPE,
    sort: z.enum(SORTS).optional(),
    before: z.string().optional(),
    after: z.string().optional(),
  })
  .superRefine((params, context) => {
    checkRanges(params, context);
    if (params.before === undefined || params.after === undefined) return;
    for (const name of ["before", "after"])
      context.addIssue({ code: "custom", message: "one page", path: [name] });
  });

/** A field of the form; `sortBy` is the order's field. */
export type ClanSearchField =
  (typeof FILTER_PARAMS)[number] | "region" | "sortBy" | "tagOrName";
/** The form's fields as typed; empty: not set. */
export type ClanSearchFields = Readonly<Record<ClanSearchField, string>>;

/** The form's fields of a search; without one, the default search's. */
export function clanSearchFields(
  params: ClanSearchParams | null,
): ClanSearchFields {
  const form = new URLSearchParams(params?.formParams);
  const field = (name: string) => form.get(name) ?? "";
  return {
    activeMembersMin: field("activeMembersMin"),
    activeMembersMax: field("activeMembersMax"),
    avgRatingMin: field("avgRatingMin"),
    avgRatingMax: field("avgRatingMax"),
    gamesPerActiveMemberPerDayMin: field("gamesPerActiveMemberPerDayMin"),
    gamesPerActiveMemberPerDayMax: field("gamesPerActiveMemberPerDayMax"),
    region: field("region"),
    sortBy: (params?.sort ?? DEFAULT_CLAN_SORT).field,
    tagOrName: field("tagOrName"),
  };
}

/** Validated form fields. @throws InvalidUrlParamsError */
function parseForm(formParams: string) {
  return parseUrlParams(FORM_SCHEMA, new URLSearchParams(formParams));
}

/**
 * The form's search, from its fields in form order (legacy `FormData`:
 * disabled fields are left out). `sortBy` becomes the descending sort, which
 * the search validates.
 */
export function submittedClanSearch(
  fields: Iterable<readonly [string, string]>,
): ClanSearchParams {
  const formParams = new URLSearchParams();
  let sortField: string = DEFAULT_CLAN_SORT.field;
  for (const [name, value] of fields) {
    if (name === "sortBy") {
      sortField = value;
    } else {
      formParams.append(name, value);
    }
  }
  return {
    formParams: formParams.toString(),
    sort: new SortParameter(sortField, SORTING_ORDER.DESC),
    cursor: null,
  };
}

/**
 * A `?type=clan-search` link's search. Other parameters are ignored and a
 * missing sort is the default.
 *
 * @throws InvalidUrlParamsError for invalid values, e.g. `region=XX`
 */
export function parseClanSearchParams(
  search: URLSearchParams,
): ClanSearchParams {
  const params = parseUrlParams(URL_SCHEMA, search);
  return {
    formParams: new URLSearchParams(
      [...search].filter(([name]) => FORM_PARAM_NAMES.includes(name)),
    ).toString(),
    sort:
      params.sort === undefined
        ? DEFAULT_CLAN_SORT
        : SortParameter.fromPrefixedString(params.sort),
    cursor: Cursor.fromUrlSearchParams(search),
  };
}

/**
 * The URL params of a valid search in canonical form: the filled form fields
 * in form order (numbers normalized, the text trimmed), the cursor, the sort
 * unless it's the default.
 */
export function clanSearchUrlParams({
  formParams,
  sort,
  cursor,
}: ClanSearchParams): URLSearchParams {
  const fields = new URLSearchParams(formParams);
  const search = new URLSearchParams();
  for (const name of FILTER_PARAMS) {
    const value = fields.get(name);
    if (value !== null && value !== "")
      search.append(name, normalizeDecimal(value));
  }
  const region = fields.get("region");
  if (region !== null && region !== "") search.append("region", region);
  const text = fields.get("tagOrName")?.trim();
  if (text !== undefined && text !== "") search.append("tagOrName", text);
  if (cursor !== null)
    search.append(cursor.direction.relativePosition, cursor.token);
  const prefixedSort = sort.toPrefixedString();
  if (prefixedSort !== DEFAULT_CLAN_SORT.toPrefixedString())
    search.append("sort", prefixedSort);
  return search;
}

/** The clan search route's parameter names. */
export const CLAN_SEARCH_URL_PARAMS: readonly string[] = [...URL_PARAM_NAMES];

/**
 * The clan search route's URL in canonical form; empty for the default search.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalClanSearch(search: URLSearchParams): URLSearchParams {
  return clanSearchUrlParams(parseClanSearchParams(search));
}

/**
 * The trimmed tag or name to search by; null searches by the filters.
 *
 * @throws InvalidUrlParamsError for invalid form fields
 */
export function clanSearchText({
  formParams,
}: ClanSearchParams): string | null {
  const text = parseForm(formParams).tagOrName?.trim();
  return text === undefined || text === "" ? null : text;
}

/**
 * The validated sort. Tag or name searches don't use it, but their URL keeps
 * it.
 *
 * @throws InvalidUrlParamsError for an unknown sort
 */
export function clanSort({ sort }: ClanSearchParams): ClanSort {
  const prefixed = sort.toPrefixedString();
  if (!isClanSort(prefixed))
    throw new InvalidUrlParamsError([["sort", prefixed]]);
  return prefixed;
}

/**
 * The request of a search by filters: filled filters only, the server
 * defaults apply to the others.
 *
 * @throws InvalidUrlParamsError for invalid form fields or sort
 */
export function clanCursorQuery(params: ClanSearchParams): ClanCursorQuery {
  const form = parseForm(params.formParams);
  const query: ClanCursorQuery = {};
  for (const name of FILTER_PARAMS) {
    const value = form[name];
    if (value != null) query[name] = value;
  }
  if (form.region !== undefined && form.region !== "")
    query.region = form.region;
  query.sort = clanSort(params);
  if (params.cursor !== null)
    query[params.cursor.direction.relativePosition] = params.cursor.token;
  return query;
}

/** The cursor of a pagination button; First has none. */
export function pageCursor(params: PageParams): Cursor | null {
  for (const direction of Object.values(NAVIGATION_DIRECTION)) {
    const token = params[direction.relativePosition];
    if (token !== undefined) return new Cursor(token, direction);
  }
  return null;
}

/** Labels of the stats filters, as in their legacy error messages. */
export const CLAN_SEARCH_FILTER_LABELS: Readonly<
  Record<ClanSearchFilterPrefix, string>
> = Object.freeze({
  activeMembers: "Active members",
  avgRating: "Average MMR",
  gamesPerActiveMemberPerDay: "Games per active member per day",
});

/** The typed min and max of a stats filter. */
export interface ClanSearchFilterRange {
  readonly prefix: ClanSearchFilterPrefix;
  readonly min: string;
  readonly max: string;
}

/** Legacy `FormUtil.getFormErrors`: every max must be at least its min. */
export function clanSearchFilterErrors(
  ranges: readonly ClanSearchFilterRange[],
): string {
  return ranges
    .flatMap(({ prefix, min, max }) => {
      if (min === "" || max === "") return [];
      if (Number.parseFloat(max) >= Number.parseFloat(min)) return [];
      const label = CLAN_SEARCH_FILTER_LABELS[prefix];
      return [`${label} Max must be greater than or equal to ${label} Min`];
    })
    .join(". ");
}

/** Games per active member per day; null when unknown or without members. */
export function gamesPerActiveMemberPerDay(clan: Clan): number | null {
  if (clan.games == null || clan.activeMembers == null) return null;
  if (clan.activeMembers === 0) return null;
  return clan.games / clan.activeMembers / SERVER_CONSTANTS.clanStatsDepthDays;
}
