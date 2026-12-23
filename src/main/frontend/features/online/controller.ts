import type { QueryClient } from "@tanstack/query-core";
import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { seasonStateQuery } from "../../core/queries/seasonState";
import type { AppNavigation } from "../../core/services/navigation";
import { ifCurrent, type RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import {
  onlineSearchParams,
  parseOnlineForm,
  parseOnlineParams,
  type OnlineParams,
} from "./model";

/** The online tool's route (plan §11.1). */
export const ONLINE_PATH = "/stats/online";

export interface OnlineState {
  readonly shown: OnlineParams | null;
}

/** The shown period, from the route's URL or the form. */
export interface OnlineController extends ReadonlyStore<OnlineState> {
  /**
   * The route's URL: loads and shows its period, unless it's the shown one
   * or the URL has none (the bare route shows the form only). Invalid
   * parameters and failures are shown as an error, without a period.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The submitted form fields: loads and shows them, then records the URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
}

export interface OnlineControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

function sameParams(a: OnlineParams, b: OnlineParams | null): boolean {
  return (
    b !== null &&
    onlineSearchParams(a).toString() === onlineSearchParams(b).toString()
  );
}

export function createOnlineController({
  queryClient,
  client,
  runRequest,
  navigation,
}: OnlineControllerOptions): OnlineController {
  const store = createStore<OnlineState>(() => ({ shown: null }));
  // Loads started; a result of an older one is dropped.
  let loads = 0;

  // Loads and shows the period; false if it was superseded.
  async function load(params: OnlineParams): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every request refetches, like legacy.
    const season = await ifCurrent(
      queryClient.query(seasonStateQuery(client, params.to, params.period)),
      () => current === loads,
    );
    if (season === undefined) return false;
    store.setState({ shown: params });
    return true;
  }

  return {
    showUrl: async (search) => {
      if (!search.has("to") && !search.has("period")) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const params = parseOnlineParams(search);
        if (!sameParams(params, store.getState().shown)) await load(params);
      });
      const current = loads;
      // A failed URL shows no result, not the previous one's.
      if (!(await request) && current === loads)
        store.setState({ shown: null });
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = parseOnlineForm(fields);
        if (await load(params))
          recordUrl(ONLINE_PATH, onlineSearchParams(params));
      });
    },
    getState: store.getState,
    subscribe: store.subscribe,
  };
}
