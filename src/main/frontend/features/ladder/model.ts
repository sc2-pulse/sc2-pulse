// Port of legacy LadderUtil.js (without the DOM).

import { z } from "zod";
import { NAVIGATION_DIRECTION } from "../../core/domain/enums";
import type { NavigationDirection } from "../../core/domain/enums";
import type { PageParams } from "../../core/domain/pagination";
import { parseUrlParams } from "../../core/domain/urlParams";
import type { LadderFilter } from "../../core/queries/stats";
import type { LadderQuery } from "../../core/queries/teams";
import {
  LADDER_FILTER_ARRAYS,
  LADDER_FILTER_SHAPE,
  ladderFilterOf,
  ladderFilterUrlParams,
} from "./filter";

/** The only sortable field; legacy always sent the default. */
export type LadderSort = "rating" | "-rating";
export const DEFAULT_LADDER_SORT: LadderSort = "-rating";

/** A ladder page: the form's filter, the page's cursor and the sort. */
export interface LadderParams {
  readonly filter: LadderFilter;
  /** The page's cursor; none for the first page. */
  readonly cursor: PageParams;
  readonly sort: LadderSort;
}

/** What the form shows: the filter's first page, the best teams first. */
export function ladderFirstPage(filter: LadderFilter): LadderParams {
  return { filter, cursor: {}, sort: DEFAULT_LADDER_SORT };
}

const CURSORS = ["before", "after"] as const;

const LADDER_SCHEMA = z
  .object({
    ...LADDER_FILTER_SHAPE,
    sort: z.enum(["rating", "-rating"]).optional(),
    before: z.string().min(1).optional(),
    after: z.string().min(1).optional(),
  })
  .superRefine((params, context) => {
    if (params.before === undefined || params.after === undefined) return;
    // One page: a cursor of one direction.
    for (const name of CURSORS)
      context.addIssue({
        code: "custom",
        path: [name],
        message: "both cursors",
      });
  });

/**
 * A `?type=ladder` link (legacy `HistoryUtil.restoreState`). A missing sort
 * is the default, like the API's.
 *
 * @throws InvalidUrlParamsError
 */
export function parseLadderParams(search: URLSearchParams): LadderParams {
  const { sort, before, after, ...filter } = parseUrlParams(
    LADDER_SCHEMA,
    search,
    { arrays: LADDER_FILTER_ARRAYS },
  );
  let cursor: PageParams = {};
  if (before !== undefined) cursor = { before };
  else if (after !== undefined) cursor = { after };
  return {
    filter: ladderFilterOf(filter),
    cursor,
    sort: sort ?? DEFAULT_LADDER_SORT,
  };
}

/** The form's errors (legacy `FormUtil.getFormErrors`); "" if none. */
export function ladderFormErrors(fields: URLSearchParams): string {
  const errors: string[] = [];
  for (const name of LADDER_FILTER_ARRAYS)
    if (fields.getAll(name).length === 0)
      errors.push(`You must select at least one ${name}`);
  return errors.join(". ");
}

/** The page's direction: backward for a "before" cursor. */
export function cursorDirection(cursor: PageParams): NavigationDirection {
  return cursor.before === undefined
    ? NAVIGATION_DIRECTION.FORWARD
    : NAVIGATION_DIRECTION.BACKWARD;
}

export function ladderRequest({
  filter,
  cursor,
  sort,
}: LadderParams): LadderQuery {
  return {
    season: filter.season,
    queue: filter.queue,
    teamType: filter.teamType,
    region: [...filter.regions],
    league: [...filter.leagues],
    sort,
    ...cursor,
  };
}

/**
 * The page's URL in its canonical form: the form's parameters, the cursor,
 * then the sort unless it's the default.
 */
export function ladderUrlParams({
  filter,
  cursor,
  sort,
}: LadderParams): URLSearchParams {
  const search = ladderFilterUrlParams(filter);
  for (const name of CURSORS) {
    const token = cursor[name];
    if (token !== undefined) search.append(name, token);
  }
  if (sort !== DEFAULT_LADDER_SORT) search.append("sort", sort);
  return search;
}

/** The ladder route's parameter names. */
export const LADDER_URL_PARAMS: readonly string[] = Object.keys(
  LADDER_SCHEMA.shape,
);

/**
 * The page of the ladder route's URL; null for the bare route: no ladder
 * parameter. A partial filter, a cursor or a sort alone are invalid.
 *
 * @throws InvalidUrlParamsError
 */
export function ladderParamsOfUrl(
  search: URLSearchParams,
): LadderParams | null {
  return LADDER_URL_PARAMS.some((name) => search.has(name))
    ? parseLadderParams(search)
    : null;
}

/**
 * The ladder route's URL in canonical form; none for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalLadderSearch(
  search: URLSearchParams,
): URLSearchParams {
  const params = ladderParamsOfUrl(search);
  return params === null ? new URLSearchParams() : ladderUrlParams(params);
}

/** The following ladder's URL: the form's parameters. */
export function followingLadderUrlParams(
  filter: LadderFilter,
): URLSearchParams {
  return ladderFilterUrlParams(filter);
}
