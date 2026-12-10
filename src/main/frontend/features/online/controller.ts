import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { seasonStateQuery } from "../../core/queries/seasonState";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { onlineSearchParams, type OnlineParams } from "./model";

/**
 * The shown period. Shared by the form and legacy history restoration
 * (`SC2PulseReact.showOnline`); the URL is written through legacy history
 * until the router takeover (plan §7.3).
 */
export interface OnlineController {
  /** Loads the period, then shows it; the overlay and errors are legacy's. */
  readonly show: (params: OnlineParams) => Promise<void>;
  readonly getShown: () => OnlineParams | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createOnlineController(
  queryClient: QueryClient,
  client: ApiClient,
): OnlineController {
  let shown: OnlineParams | null = null;
  const listeners = new Set<() => void>();
  return {
    show: (params) =>
      runLegacyRequest(
        async () => {
          // staleTime 0: every request refetches, like legacy.
          await queryClient.query(
            seasonStateQuery(client, params.to, params.period),
          );
          shown = params;
          for (const listener of listeners) listener();
        },
        { search: onlineSearchParams(params), hash: "#online" },
      ),
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
