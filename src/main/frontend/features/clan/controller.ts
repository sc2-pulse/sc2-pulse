import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { NAVIGATION_DIRECTION } from "../../core/domain/enums";
import {
  createCursorMeta,
  emptyResultMeta,
  type CursorMeta,
  type CursorNavigation,
} from "../../core/domain/pagination";
import {
  clanCursorSearchQuery,
  clanTextSearchQuery,
  type Clan,
} from "../../core/queries/clans";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import {
  clanCursorQuery,
  clanSearchText,
  clanSearchUrlParams,
  clanSort,
  isBareClanSearch,
  parseClanSearchParams,
  type ClanSearchParams,
} from "./model";

/** The clan search's route (plan §11.1). */
export const CLAN_SEARCH_PATH = "/search/clans";

export interface ClanSearchPages {
  readonly navigation: CursorNavigation;
  readonly meta: CursorMeta;
}

export interface ClanSearchResult {
  /** The search of the shown clans. */
  readonly params: ClanSearchParams;
  readonly clans: readonly Clan[];
  /** Cursor pagination; null for tag or name results (one page). */
  readonly pages: ClanSearchPages | null;
}

export interface ClanSearchState {
  readonly shown: ClanSearchResult | null;
}

/** The shown search, from the route's URL, the form and the pagination. */
export interface ClanSearchController extends ReadonlyStore<ClanSearchState> {
  /** Searches and shows the result, then records its URL. */
  readonly show: (params: ClanSearchParams) => Promise<void>;
  /**
   * The route's URL: searches it, unless it's the shown search or the URL
   * has no search (the bare route shows the form only). Invalid parameters
   * and failures are shown as an error, without a result.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
}

export interface ClanSearchControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

const searchUrl = (params: ClanSearchParams) =>
  clanSearchUrlParams(params).toString();

export function createClanSearchController({
  queryClient,
  client,
  runRequest,
  navigation,
}: ClanSearchControllerOptions): ClanSearchController {
  const store = createStore<ClanSearchState>(() => ({ shown: null }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

  async function search(params: ClanSearchParams): Promise<ClanSearchResult> {
    // Validated for tag or name searches too: their URL keeps the sort.
    clanSort(params);
    // staleTime 0: every search refetches, like legacy.
    const text = clanSearchText(params);
    if (text !== null) {
      const clans = await queryClient.query(clanTextSearchQuery(client, text));
      return { params, clans, pages: null };
    }
    const page = await queryClient.query(
      clanCursorSearchQuery(client, clanCursorQuery(params)),
    );
    const clans = page.result ?? [];
    const direction = params.cursor?.direction ?? NAVIGATION_DIRECTION.FORWARD;
    const { shown } = store.getState();
    // Past the last page: the current page stays, its next buttons disabled.
    if (clans.length === 0 && params.cursor !== null && shown?.pages != null)
      return {
        ...shown,
        pages: {
          ...shown.pages,
          meta: emptyResultMeta(shown.pages.meta, direction),
        },
      };
    return {
      params,
      clans,
      pages: {
        navigation: page.navigation,
        meta: createCursorMeta(
          page,
          params.cursor === null || page.navigation.before == null,
          direction,
        ),
      },
    };
  }

  // Searches and shows the result; false if it was superseded.
  async function load(params: ClanSearchParams): Promise<boolean> {
    const current = ++loads;
    const result = await ifCurrent(search(params), () => current === loads);
    if (result === undefined) return false;
    store.setState({ shown: result });
    return true;
  }

  return {
    show: async (params) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const isShown = await load(params);
        const { shown } = store.getState();
        // The shown search: an empty page keeps the current one.
        if (isShown && shown !== null)
          recordUrl(CLAN_SEARCH_PATH, clanSearchUrlParams(shown.params));
      });
    },
    showUrl: async (urlParams) => {
      if (isBareClanSearch(urlParams)) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const params = parseClanSearchParams(urlParams);
        const { shown } = store.getState();
        if (shown === null || searchUrl(params) !== searchUrl(shown.params))
          await load(params);
      });
      const current = loads;
      // A failed URL shows no result, not the previous one's.
      if (!(await request) && current === loads)
        store.setState({ shown: null });
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
