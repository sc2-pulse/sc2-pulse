import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { seasonStateQuery } from "../../core/queries/seasonState";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import {
  onlineSearchParams,
  parseOnlineForm,
  parseOnlineParams,
  type OnlineParams,
} from "./model";

/**
 * The shown period. Shared by the form and legacy history restoration
 * (`SC2PulseReact.showOnline`); the URL is written through legacy history
 * until the router takeover (plan §7.3).
 */
export interface OnlineController {
  /**
   * Loads the period of a `?type=online` link, then shows it; the overlay and
   * errors, invalid parameters included, are legacy's.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** Like `showUrl`, for the submitted form fields. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => OnlineParams | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createOnlineController(
  queryClient: QueryClient,
  client: ApiClient,
): OnlineController {
  let shown: OnlineParams | null = null;
  const listeners = new Set<() => void>();

  // Invalid params throw inside the request: legacy shows the error.
  function run(getParams: () => OnlineParams): Promise<void> {
    return runLegacyRequest(
      async () => {
        const params = getParams();
        // staleTime 0: every request refetches, like legacy.
        await queryClient.query(
          seasonStateQuery(client, params.to, params.period),
        );
        shown = params;
        for (const listener of listeners) listener();
        return params;
      },
      (params) => ({ search: onlineSearchParams(params), hash: "#online" }),
    );
  }

  return {
    showUrl: (search) => run(() => parseOnlineParams(search)),
    showForm: (fields) => run(() => parseOnlineForm(fields)),
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
