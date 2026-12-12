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
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import {
  clanCursorQuery,
  clanSearchText,
  clanSearchUrlParams,
  clanSort,
  parseClanSearchParams,
  type ClanSearchParams,
} from "./model";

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

/**
 * The shown search. Shared by the form, the pagination and legacy history
 * restoration (`SC2PulseReact.showClanSearch`); the URL is written through
 * legacy history until the router takeover (plan §7.3).
 */
export interface ClanSearchController {
  /** Searches, then shows the result; the overlay and errors are legacy's. */
  readonly show: (params: ClanSearchParams) => Promise<void>;
  /**
   * Like `show`, for a `?type=clan-search` link: invalid parameters are
   * reported like failed requests.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getShown: () => ClanSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createClanSearchController(
  queryClient: QueryClient,
  client: ApiClient,
): ClanSearchController {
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

  // Invalid params throw inside the request: legacy shows the error.
  function run(getParams: () => ClanSearchParams): Promise<void> {
    return runLegacyRequest(
      async () => {
        const result = await search(getParams());
        shown = result;
        for (const listener of listeners) listener();
        return result;
      },
      // The shown search: an empty page keeps the current one.
      (result) => ({
        search: clanSearchUrlParams(result.params),
        hash: "#search-clan",
      }),
    );
  }

  return {
    show: (params) => run(() => params),
    showUrl: (urlParams) => run(() => parseClanSearchParams(urlParams)),
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
