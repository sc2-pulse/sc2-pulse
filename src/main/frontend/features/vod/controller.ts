import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { vodMatchesQuery, type LadderMatch } from "../../core/queries/matches";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { checkTeamStates } from "../matches";
import {
  parseVodSearchParams,
  vodMatchesRequest,
  vodSearchUrlParams,
  type VodSearchParams,
} from "./model";

export interface VodSearchResult {
  readonly params: VodSearchParams;
  /** The loaded pages' matches, newest first. */
  readonly matches: readonly LadderMatch[];
  /** The next page's cursor; null on the last page (the server's cursor). */
  readonly next: string | null;
}

/**
 * The shown VOD search. Shared by the form and legacy history restoration
 * (`SC2PulseReact.showVodSearch`); the URL is written through legacy history
 * until the router takeover (plan §7.3). Invalid parameters are reported like
 * failed requests, without a request.
 */
export interface VodSearchController {
  /** The form's fields or a `?type=vod-search` link. */
  readonly show: (search: URLSearchParams) => Promise<void>;
  /** Appends the next page ("More matches"); no history entry. */
  readonly showMore: () => Promise<void>;
  readonly getShown: () => VodSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createVodSearchController(
  queryClient: QueryClient,
  client: ApiClient,
): VodSearchController {
  let shown: VodSearchResult | null = null;
  // Searches started; a page of an older search is dropped.
  let searches = 0;
  const listeners = new Set<() => void>();

  async function load(
    params: VodSearchParams,
    previous: readonly LadderMatch[],
    after: string | null,
    search: number,
  ): Promise<VodSearchResult> {
    // staleTime 0: every search refetches, like legacy.
    const page = await queryClient.query(
      vodMatchesQuery(client, vodMatchesRequest(params, after)),
    );
    const matches = page.result ?? [];
    // A broken response fails the request, before anything renders.
    checkTeamStates(matches);
    // The server sends a next cursor for full pages only (legacy hid "More
    // matches" after a page shorter than a batch).
    const result = {
      params,
      matches: [...previous, ...matches],
      next: page.navigation.after ?? null,
    };
    if (search !== searches) return result;
    shown = result;
    for (const listener of listeners) listener();
    return result;
  }

  return {
    show: (search) =>
      runLegacyRequest(
        () => load(parseVodSearchParams(search), [], null, ++searches),
        (result) => ({
          search: vodSearchUrlParams(result.params),
          hash: "#search-vod",
        }),
      ),
    showMore: () => {
      const current = shown;
      if (current?.next == null) return Promise.resolve();
      return runLegacyRequest(() =>
        load(current.params, current.matches, current.next, searches),
      );
    },
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
