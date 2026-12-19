import type { QueryClient } from "@tanstack/query-core";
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
import type { RunRequest } from "../../core/services/requests";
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

/** The shown search, from the route's URL, the form and the pagination. */
export interface ClanSearchController {
  /** Searches and shows the result, then records its URL. */
  readonly show: (params: ClanSearchParams) => Promise<void>;
  /**
   * The route's URL: searches it, unless it's the shown search or the URL
   * has no search (the bare route shows the form only). Invalid parameters
   * are shown as an error, the shown result stays.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getShown: () => ClanSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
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
  let shown: ClanSearchResult | null = null;
  const listeners = new Set<() => void>();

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

  async function load(params: ClanSearchParams): Promise<void> {
    shown = await search(params);
    for (const listener of listeners) listener();
  }

  return {
    show: async (params) => {
      await runRequest(async () => {
        await load(params);
        // The shown search: an empty page keeps the current one.
        if (shown !== null)
          navigation.show(CLAN_SEARCH_PATH, clanSearchUrlParams(shown.params));
      });
    },
    showUrl: async (urlParams) => {
      if (isBareClanSearch(urlParams)) return;
      await runRequest(async () => {
        const params = parseClanSearchParams(urlParams);
        if (shown === null || searchUrl(params) !== searchUrl(shown.params))
          await load(params);
      });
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
