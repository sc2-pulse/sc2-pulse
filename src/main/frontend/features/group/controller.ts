import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { parseGroupParams, type GroupIds } from "../../core/domain/group";
import {
  clanHistoryQuery,
  groupEntitiesQuery,
  type GroupEntities,
} from "../../core/queries/group";
import type { CursorPage } from "../../ui/useCursorPages";
import { showLegacyModal } from "../../legacy-bridge/legacyCharacter";
import { pushLegacyGroupHistory } from "../../legacy-bridge/legacyGroup";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { clanHistoryRows, groupHeaderText, type ClanHistoryRow } from "./model";

/** The legacy modal of the view (`fragments/group.html`). */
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
 * The group view (legacy `GroupUtil`) in the legacy modal `#group`: opened by
 * group links (`SC2PulseReact.openGroup`) and `?type=group&…` links
 * (`showUrl`). Failed opens show the legacy error dialog and keep the shown
 * group.
 */
export interface GroupController {
  /** Never rejects. */
  readonly open: (ids: GroupIds) => Promise<void>;
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getState: () => GroupState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Legacy `GroupUtil.createHeaderText`; null before the first group. */
  readonly title: () => string | null;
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
}

export function createGroupController({
  queryClient,
  client,
  reportError,
}: GroupControllerOptions): GroupController {
  let state: GroupState = { shown: null };
  let opens = 0;
  const listeners = new Set<() => void>();

  function update(changes: Partial<GroupState>): void {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

  // Legacy `loadAndShowGroup`: entities, then the modal and history.
  async function open(ids: GroupIds): Promise<void> {
    const openId = ++opens;
    await runLegacyRequest(async () => {
      const entities = await queryClient.query({
        ...groupEntitiesQuery(client, ids),
        staleTime: 0,
      });
      if (openId === opens) update({ shown: { ids, entities, openId } });
    });
    // Failed or superseded.
    if (state.shown?.openId !== openId) return;
    // Not awaited, like legacy: history restoration shows the URL's tabs
    // before the modal's "shown" event deactivates the main tabs.
    void showLegacyModal(GROUP_MODAL_ID);
    pushLegacyGroupHistory(ids);
  }

  return {
    open,
    showUrl: async (search) => {
      let ids: GroupIds;
      try {
        ids = parseGroupParams(search);
      } catch (error) {
        await runLegacyRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      await open(ids);
    },
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    title: () =>
      state.shown === null ? null : groupHeaderText(state.shown.entities),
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
