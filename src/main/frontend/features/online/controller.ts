import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { seasonStateQuery } from "../../core/queries/seasonState";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import {
  onlineSearchParams,
  parseOnlineForm,
  parseOnlineParams,
  type OnlineParams,
} from "./model";

/** The online tool's route (plan §11.1). */
export const ONLINE_PATH = "/stats/online";

/** The shown period, from the route's URL or the form. */
export interface OnlineController {
  /**
   * The route's URL: loads and shows its period, unless it's the shown one
   * or the URL has none (the bare route shows the form only). Invalid
   * parameters are shown as an error, the shown period stays.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The submitted form fields: loads and shows them, then records the URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => OnlineParams | null;
  readonly subscribe: (listener: () => void) => () => void;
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
  let shown: OnlineParams | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();

  // Loads and shows the period; false if it was superseded.
  async function load(params: OnlineParams): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every request refetches, like legacy.
    await queryClient.query(seasonStateQuery(client, params.to, params.period));
    if (current !== loads) return false;
    shown = params;
    for (const listener of listeners) listener();
    return true;
  }

  return {
    showUrl: async (search) => {
      if (!search.has("to") && !search.has("period")) return;
      await runRequest(async () => {
        const params = parseOnlineParams(search);
        // Drops an older load that would replace the shown period.
        if (sameParams(params, shown)) loads++;
        else await load(params);
      });
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = parseOnlineForm(fields);
        if (await load(params))
          recordUrl(ONLINE_PATH, onlineSearchParams(params));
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
