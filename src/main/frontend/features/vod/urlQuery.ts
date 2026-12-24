import type { ApiClient } from "../../core/api/client";
import { vodMatchesQuery, type LadderMatch } from "../../core/queries/matches";
import type { InfiniteQueryDefinition } from "../../core/queries/query";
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

/** A page of matches. */
export interface VodSearchPage {
  /** Newest first. */
  readonly matches: readonly LadderMatch[];
  /** The next page's cursor; null on the last page. */
  readonly next: string | null;
}

/**
 * The matches of the route's URL. The bare route is the default search: every
 * match with a VOD.
 *
 * @throws InvalidUrlParamsError
 */
export function vodSearchUrlPages(
  client: ApiClient,
  search: URLSearchParams,
): InfiniteQueryDefinition<VodSearchPage> {
  return vodSearchPages(client, parseVodSearchParams(search));
}

export function vodSearchPages(
  client: ApiClient,
  params: VodSearchParams,
): InfiniteQueryDefinition<VodSearchPage> {
  return {
    queryKey: [VOD_SEARCH_RESOURCE, vodSearchUrlParams(params).toString()],
    queryFn: async ({ pageParam }) => {
      const { queryFn } = vodMatchesQuery(
        client,
        vodMatchesRequest(params, pageParam),
      );
      const page = await queryFn();
      const matches = page.result ?? [];
      // A broken response fails the request, before anything renders.
      checkTeamStates(matches);
      // The server sends a next cursor for full pages only.
      return { matches, next: page.navigation.after ?? null };
    },
    initialPageParam: null,
    getNextPageParam: ({ next }) => next,
  };
}
