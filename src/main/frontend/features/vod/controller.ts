import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { vodMatchesQuery, type LadderMatch } from "../../core/queries/matches";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import { checkTeamStates } from "../matches";
import {
  isBareVodSearch,
  parseVodSearchParams,
  vodMatchesRequest,
  vodSearchUrlParams,
  type VodSearchParams,
} from "./model";

/** The VOD search's route (plan §11.1). */
export const VOD_SEARCH_PATH = "/search/vods";

export interface VodSearchResult {
  readonly params: VodSearchParams;
  /** The loaded pages' matches, newest first. */
  readonly matches: readonly LadderMatch[];
  /** The next page's cursor; null on the last page (the server's cursor). */
  readonly next: string | null;
}

export interface VodSearchState {
  readonly shown: VodSearchResult | null;
}

/**
 * The shown VOD search, from the route's URL or the form. Invalid parameters
 * are shown as an error, without a request.
 */
export interface VodSearchController extends ReadonlyStore<VodSearchState> {
  /** The form's fields (the URL's parameters), then their URL. */
  readonly show: (fields: URLSearchParams) => Promise<void>;
  /**
   * The route's URL: searches it, unless it's the shown search or the URL
   * has no filter (the bare route shows the form only, also for a search
   * without filters). A failed URL shows no result.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** Appends the next page ("More matches"); no history entry. */
  readonly showMore: () => Promise<void>;
}

export interface VodSearchControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

const searchUrl = (params: VodSearchParams) =>
  vodSearchUrlParams(params).toString();

export function createVodSearchController({
  queryClient,
  client,
  runRequest,
  navigation,
}: VodSearchControllerOptions): VodSearchController {
  const store = createStore<VodSearchState>(() => ({ shown: null }));
  // Searches started; a result of an older one is dropped.
  let searches = 0;

  // Loads and shows a page; false if it was superseded.
  async function load(
    params: VodSearchParams,
    previous: readonly LadderMatch[],
    after: string | null,
    isCurrent: () => boolean,
  ): Promise<boolean> {
    // staleTime 0: every search refetches, like legacy.
    const page = await ifCurrent(
      queryClient.query(
        vodMatchesQuery(client, vodMatchesRequest(params, after)),
      ),
      isCurrent,
    );
    if (page === undefined) return false;
    const matches = page.result ?? [];
    // A broken response fails the request, before anything renders.
    checkTeamStates(matches);
    // The server sends a next cursor for full pages only (legacy hid "More
    // matches" after a page shorter than a batch).
    store.setState({
      shown: {
        params,
        matches: [...previous, ...matches],
        next: page.navigation.after ?? null,
      },
    });
    return true;
  }

  function loadSearch(params: VodSearchParams): Promise<boolean> {
    const search = ++searches;
    return load(params, [], null, () => search === searches);
  }

  return {
    show: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = parseVodSearchParams(fields);
        if (await loadSearch(params))
          recordUrl(VOD_SEARCH_PATH, vodSearchUrlParams(params));
      });
    },
    showUrl: async (search) => {
      if (isBareVodSearch(search)) return;
      // Drops older loads: the URL is the newest request.
      searches++;
      const request = runRequest(async () => {
        const params = parseVodSearchParams(search);
        const { shown } = store.getState();
        if (shown === null || searchUrl(params) !== searchUrl(shown.params))
          await loadSearch(params);
      });
      const current = searches;
      // A failed URL shows no result, not the previous one's.
      if (!(await request) && current === searches)
        store.setState({ shown: null });
    },
    showMore: async () => {
      const current = store.getState().shown;
      if (current?.next == null) return;
      await runRequest(async () => {
        await load(
          current.params,
          current.matches,
          current.next,
          () => store.getState().shown === current,
        );
      });
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
