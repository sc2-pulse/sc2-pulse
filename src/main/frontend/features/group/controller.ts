import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import {
  GROUP_PATH,
  groupSearchParams,
  parseGroupParams,
  type GroupIds,
} from "../../core/domain/group";
import { viewHead, type PageHead } from "../../core/domain/pageHead";
import {
  clanHistoryQuery,
  groupEntitiesQuery,
  type GroupEntities,
} from "../../core/queries/group";
import { seededStaleTime } from "../../core/queries/seeds";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import type { CursorPage } from "../../ui/useCursorPages";
import {
  clanHistoryRows,
  groupHead,
  isEmptyGroupEntities,
  type ClanHistoryRow,
} from "./model";

/** The view's overlay id (legacy modal `#group`). */
export const GROUP_MODAL_ID = "group";

export interface GroupShown {
  readonly ids: GroupIds;
  /** The entities the group is built from (the Group tab, the title). */
  readonly entities: GroupEntities;
  /** Increments with every open; the tabs start over, like legacy. */
  readonly openId: number;
}

export interface GroupState {
  readonly shown: GroupShown | null;
}

/**
 * The group view (legacy `GroupUtil`), the overlay route `/group[/{tab}]`:
 * opened by group links (`open`) and its route (`showUrl`). Failed opens show
 * the error dialog and keep the shown group and URL.
 */
export interface GroupController {
  /**
   * Loads the group, then shows its route, the Group tab like legacy. Never
   * rejects.
   */
  readonly open: (ids: GroupIds) => Promise<void>;
  /**
   * The route's ids: loads them unless they are the shown group. Invalid ids
   * are shown as an error.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getState: () => GroupState;
  readonly subscribe: (listener: () => void) => () => void;
  /**
   * The page's title (legacy `GroupUtil.generatePageTitle`) and description
   * of the URL's group, the not-found texts if it has no entities; null
   * until it's loaded.
   *
   * @param search the route's search
   * @param tabTitle the shown tab's title
   */
  /**
   * The route's group was loaded and none of its entities exist (the
   * not-found view, plan §11.4 D3).
   *
   * @param search the route's search
   */
  readonly isMissing: (search: URLSearchParams) => boolean;
  readonly head: (search: URLSearchParams, tabTitle: string) => PageHead | null;
  /**
   * A page of the group's clan membership events (the "Clan" tab). A page
   * whose events lack their character or clan fails and is reported.
   */
  readonly loadClanHistory: (
    ids: GroupIds,
    after: string | null,
  ) => Promise<CursorPage<ClanHistoryRow>>;
}

export interface GroupControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  /**
   * Failures with a place on the page (a tab's ×) that aren't failed
   * requests, which the query client reports.
   */
  readonly reportError: (error: Error) => void;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

export function createGroupController({
  queryClient,
  client,
  reportError,
  runRequest,
  navigation,
}: GroupControllerOptions): GroupController {
  let state: GroupState = { shown: null };
  // Loads started; a result of an older one is dropped.
  let opens = 0;
  const listeners = new Set<() => void>();

  function update(changes: Partial<GroupState>): void {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

  // Legacy `loadAndShowGroup`; false if it failed or was superseded.
  async function load(ids: GroupIds): Promise<boolean> {
    const openId = ++opens;
    await runRequest(async () => {
      const query = groupEntitiesQuery(client, ids);
      const entities = await queryClient.query({
        ...query,
        staleTime: seededStaleTime(queryClient, query.queryKey),
      });
      if (openId === opens) update({ shown: { ids, entities, openId } });
    });
    return state.shown?.openId === openId;
  }

  const idsUrl = (ids: GroupIds) => groupSearchParams(ids).toString();

  // The shown group if it's the route's.
  function shownFor(search: URLSearchParams): GroupShown | null {
    const shown = state.shown;
    if (shown === null) return null;
    try {
      return idsUrl(parseGroupParams(search)) === idsUrl(shown.ids)
        ? shown
        : null;
    } catch {
      return null;
    }
  }

  return {
    open: async (ids) => {
      const recordUrl = navigation.prepareShow();
      if (await load(ids)) recordUrl(GROUP_PATH, groupSearchParams(ids));
    },
    showUrl: async (search) => {
      let ids: GroupIds;
      try {
        ids = parseGroupParams(search);
      } catch (error) {
        opens++;
        update({ shown: null });
        await runRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      const shown = state.shown;
      if (shown !== null && idsUrl(ids) === idsUrl(shown.ids)) {
        // Drops an older load that would replace the shown group.
        opens++;
        return;
      }
      const loading = load(ids);
      const openId = opens;
      // The URL isn't the shown group's.
      if (!(await loading) && openId === opens) update({ shown: null });
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isMissing: (search) => {
      const shown = shownFor(search);
      return shown !== null && isEmptyGroupEntities(shown.entities);
    },
    head: (search, tabTitle) => {
      const shown = shownFor(search);
      if (shown === null) return null;
      return isEmptyGroupEntities(shown.entities)
        ? viewHead("not-found")
        : groupHead(shown.entities, tabTitle);
    },
    loadClanHistory: async (ids, after) => {
      const page = await queryClient.query({
        ...clanHistoryQuery(client, ids, after),
        staleTime: 0,
      });
      let items: ClanHistoryRow[];
      try {
        items = page.result == null ? [] : clanHistoryRows(page.result);
      } catch (error) {
        const failure =
          error instanceof Error ? error : new Error(String(error));
        reportError(failure);
        throw failure;
      }
      return { items, after: page.navigation.after ?? null };
    },
  };
}
