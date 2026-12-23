import type { ApiClient } from "../../core/api/client";
import { NAVIGATION_DIRECTION } from "../../core/domain/enums";
import {
  createCursorMeta,
  type CursorMeta,
  type CursorNavigation,
} from "../../core/domain/pagination";
import {
  clanCursorSearchQuery,
  clanTextSearchQuery,
  type Clan,
} from "../../core/queries/clans";
import type { QueryDefinition } from "../../core/queries/query";
import {
  clanCursorQuery,
  clanSearchText,
  clanSearchUrlParams,
  clanSort,
  parseClanSearchParams,
  type ClanSearchParams,
} from "./model";

export const CLAN_SEARCH_PATH = "/search/clans";
/** The first element of the clan search's query keys. */
export const CLAN_SEARCH_RESOURCE = "clan-search";

export interface ClanSearchPages {
  readonly navigation: CursorNavigation;
  readonly meta: CursorMeta;
}

export interface ClanSearchResult {
  /** The search of the clans. */
  readonly params: ClanSearchParams;
  readonly clans: readonly Clan[];
  /** Cursor pagination; null for tag or name results (one page). */
  readonly pages: ClanSearchPages | null;
}

/**
 * The search of the route's URL. The bare route is the default search: all
 * clans in the default order.
 *
 * @throws InvalidUrlParamsError
 */
export function clanSearchUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<ClanSearchResult> {
  return clanSearchQuery(client, parseClanSearchParams(search));
}

/** @throws InvalidUrlParamsError */
export function clanSearchQuery(
  client: ApiClient,
  params: ClanSearchParams,
): QueryDefinition<ClanSearchResult> {
  // Validated for tag or name searches too: their URL keeps the sort.
  clanSort(params);
  const text = clanSearchText(params);
  return {
    queryKey: [CLAN_SEARCH_RESOURCE, clanSearchUrlParams(params).toString()],
    queryFn:
      text === null
        ? () => loadPage(client, params)
        : async () => ({
            params,
            clans: await clanTextSearchQuery(client, text).queryFn(),
            pages: null,
          }),
  };
}

async function loadPage(
  client: ApiClient,
  params: ClanSearchParams,
): Promise<ClanSearchResult> {
  const page = await clanCursorSearchQuery(
    client,
    clanCursorQuery(params),
  ).queryFn();
  return {
    params,
    clans: page.result ?? [],
    pages: {
      navigation: page.navigation,
      meta: createCursorMeta(
        page,
        params.cursor === null || page.navigation.before == null,
        params.cursor?.direction ?? NAVIGATION_DIRECTION.FORWARD,
      ),
    },
  };
}

/**
 * The search to show instead of a page before the first one, which has no
 * clans: the first page. Null for the other results, also for a page after the
 * last one: that's the end of the list.
 */
export function clanSearchRedirect({
  params,
  clans,
}: ClanSearchResult): URLSearchParams | null {
  return clans.length === 0 &&
    params.cursor?.direction === NAVIGATION_DIRECTION.BACKWARD
    ? clanSearchUrlParams({ ...params, cursor: null })
    : null;
}

/** The canonical search without its page. */
export function searchKey(params: ClanSearchParams): string {
  return clanSearchUrlParams({ ...params, cursor: null }).toString();
}
