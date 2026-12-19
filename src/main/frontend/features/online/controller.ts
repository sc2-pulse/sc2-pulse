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
  const listeners = new Set<() => void>();

  async function load(params: OnlineParams): Promise<void> {
    // staleTime 0: every request refetches, like legacy.
    await queryClient.query(seasonStateQuery(client, params.to, params.period));
    shown = params;
    for (const listener of listeners) listener();
  }

  return {
    showUrl: async (search) => {
      if (!search.has("to") && !search.has("period")) return;
      await runRequest(async () => {
        const params = parseOnlineParams(search);
        if (!sameParams(params, shown)) await load(params);
      });
    },
    showForm: async (fields) => {
      await runRequest(async () => {
        const params = parseOnlineForm(fields);
        await load(params);
        navigation.show(ONLINE_PATH, onlineSearchParams(params));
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
