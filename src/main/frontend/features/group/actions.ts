import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import {
  GROUP_PATH,
  groupSearchParams,
  type GroupIds,
} from "../../core/domain/group";
import { groupEntitiesQuery } from "../../core/queries/group";
import type { AppNavigation } from "../../core/services/navigation";
import type { ReadonlyStore } from "../../core/services/store";

export interface GroupViewState {
  /** Increments when the shown group is opened again: it starts over. */
  readonly reopened: number;
}

/**
 * What the group view does besides showing its URL (`urlQuery`), and its state
 * that outlives it.
 */
export interface GroupActions extends ReadonlyStore<GroupViewState> {
  /** Shows the group's route, the Group tab. The shown group is loaded again. */
  readonly open: (ids: GroupIds) => void;
}

export interface GroupActionsOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly navigation: AppNavigation;
}

export function createGroupActions({
  queryClient,
  client,
  navigation,
}: GroupActionsOptions): GroupActions {
  const store = createStore<GroupViewState>(() => ({ reopened: 0 }));

  // The route's search is canonical, like the opened one.
  function isShown(search: URLSearchParams): boolean {
    const path = navigation.currentPath();
    return (
      (path === GROUP_PATH || path.startsWith(`${GROUP_PATH}/`)) &&
      navigation.currentSearch().toString() === search.toString()
    );
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    open: (ids) => {
      const search = groupSearchParams(ids);
      if (isShown(search)) {
        // Empty until the route loaded it.
        void queryClient.resetQueries({
          queryKey: groupEntitiesQuery(client, ids).queryKey,
          exact: true,
        });
        store.setState({ reopened: store.getState().reopened + 1 });
      }
      navigation.show(GROUP_PATH, search);
    },
  };
}
