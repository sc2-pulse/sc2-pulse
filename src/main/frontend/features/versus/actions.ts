import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import {
  VERSUS_PATH,
  versusSearchParams,
  type VersusParams,
} from "../../core/domain/versus";
import { versusQuery } from "../../core/queries/versus";
import type { AppNavigation } from "../../core/services/navigation";
import type { ReadonlyStore } from "../../core/services/store";

export interface VersusViewState {
  /** Increments when the shown versus is opened again: it starts over. */
  readonly reopened: number;
}

/**
 * What the versus view does besides showing its URL (`urlQuery`), and its
 * state that outlives it.
 */
export interface VersusActions extends ReadonlyStore<VersusViewState> {
  /** Shows the versus' route. The shown versus is loaded again. */
  readonly open: (params: VersusParams) => void;
}

export interface VersusActionsOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly navigation: AppNavigation;
}

export function createVersusActions({
  queryClient,
  client,
  navigation,
}: VersusActionsOptions): VersusActions {
  const store = createStore<VersusViewState>(() => ({ reopened: 0 }));
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    open: (params) => {
      const search = versusSearchParams(params);
      // The route's search is canonical, like the opened one.
      if (
        navigation.currentPath() === VERSUS_PATH &&
        navigation.currentSearch().toString() === search.toString()
      ) {
        // Empty until the route loaded it.
        void queryClient.resetQueries({
          queryKey: versusQuery(client, params).queryKey,
          exact: true,
        });
        store.setState({ reopened: store.getState().reopened + 1 });
      }
      navigation.show(VERSUS_PATH, search);
    },
  };
}
