import type { ApiClient } from "../../core/api/client";
import { vodMatchesQuery, type LadderMatch } from "../../core/queries/matches";
import type { QueryDefinition } from "../../core/queries/query";
import { checkTeamStates } from "../matches";
import {
  parseVodSearchParams,
  vodMatchesRequest,
  vodSearchUrlParams,
  type VodSearchParams,
} from "./model";

export const VOD_SEARCH_PATH = "/search/vods";
/** The first element of the VOD search's query keys. */
export const VOD_SEARCH_RESOURCE = "vod-search";

export interface VodSearchResult {
  /** The search of the matches. */
  readonly params: VodSearchParams;
  /** Newest first. */
  readonly matches: readonly LadderMatch[];
  /** The next page's cursor; null on the last page. */
  readonly next: string | null;
}

/**
 * The search of the route's URL. The bare route is the default search: every
 * match with a VOD.
 *
 * @throws InvalidUrlParamsError
 */
export function vodSearchUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<VodSearchResult> {
  return vodSearchQuery(client, parseVodSearchParams(search));
}

/** @param after the page's cursor; null for the first page, the URL's */
export function vodSearchQuery(
  client: ApiClient,
  params: VodSearchParams,
  after: string | null = null,
): QueryDefinition<VodSearchResult> {
  const { queryFn } = vodMatchesQuery(client, vodMatchesRequest(params, after));
  return {
    queryKey: [
      VOD_SEARCH_RESOURCE,
      vodSearchUrlParams(params).toString(),
      ...(after === null ? [] : [after]),
    ],
    queryFn: async () => {
      const page = await queryFn();
      const matches = page.result ?? [];
      // A broken response fails the request, before anything renders.
      checkTeamStates(matches);
      // The server sends a next cursor for full pages only.
      return { params, matches, next: page.navigation.after ?? null };
    },
  };
}
