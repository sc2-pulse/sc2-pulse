import type { ApiClient } from "../../core/api/client";
import {
  createCursorMeta,
  type CursorMeta,
  type CursorNavigation,
} from "../../core/domain/pagination";
import type { QueryDefinition } from "../../core/queries/query";
import { ladderQuery, type LadderTeam } from "../../core/queries/teams";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import {
  cursorDirection,
  ladderParamsOfUrl,
  ladderRequest,
  ladderUrlParams,
  type LadderParams,
} from "./model";

/** The ladder's route; its tabs share the filter. */
export const LADDER_PATH = "/ladder";
/** The first element of the ladder pages' query keys. */
export const LADDER_RESOURCE = "ladder";

export interface LadderPageResult {
  /** The page's parameters. */
  readonly params: LadderParams;
  readonly teams: readonly LadderTeam[];
  readonly navigation: CursorNavigation;
  readonly meta: CursorMeta;
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The page of the ladder route's URL; null for the bare route, which opens the
 * current season's URL.
 *
 * @throws InvalidUrlParamsError
 */
export function ladderUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<LadderPageResult> | null {
  const params = ladderParamsOfUrl(search);
  return params === null ? null : ladderPageQuery(client, params);
}

export function ladderPageQuery(
  client: ApiClient,
  params: LadderParams,
): QueryDefinition<LadderPageResult> {
  const { queryFn } = ladderQuery(client, ladderRequest(params));
  return {
    queryKey: [LADDER_RESOURCE, ladderUrlParams(params).toString()],
    queryFn: async () => {
      const page = await queryFn();
      const { before, after } = params.cursor;
      return {
        params,
        teams: page.result ?? [],
        navigation: page.navigation,
        meta: createCursorMeta(
          page,
          (before === undefined && after === undefined) ||
            page.navigation.before == null,
          cursorDirection(params.cursor),
        ),
        loadedAt: SYSTEM_CLOCK.now(),
      };
    },
  };
}

/**
 * The search to show instead of a page before the first one, which has no
 * teams: the first page. Null for the other results, also for a page after the
 * last one: that's the end of the list.
 */
export function ladderRedirect({
  params,
  teams,
}: LadderPageResult): URLSearchParams | null {
  return teams.length === 0 && params.cursor.before !== undefined
    ? ladderUrlParams({ ...params, cursor: {} })
    : null;
}
