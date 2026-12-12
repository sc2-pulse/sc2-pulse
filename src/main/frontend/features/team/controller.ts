import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { recentTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import {
  parseTeamSearchForm,
  parseTeamSearchParams,
  recentTeamsRequest,
  teamSearchUrlParams,
  type TeamSearchParams,
} from "./model";

export interface TeamSearchResult {
  readonly params: TeamSearchParams;
  /** In server order; the tab sorts them. */
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The shown team search. Shared by the form and legacy history restoration
 * (`SC2PulseReact.showTeamSearch`); the URL is written through legacy history
 * until the router takeover (plan §7.3). Invalid parameters are reported like
 * failed requests, without a request.
 */
export interface TeamSearchController {
  /** A `?type=team-search` link. */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => TeamSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export function createTeamSearchController(
  queryClient: QueryClient,
  client: ApiClient,
  now: () => number,
): TeamSearchController {
  let shown: TeamSearchResult | null = null;
  const listeners = new Set<() => void>();

  function run(getParams: () => TeamSearchParams): Promise<void> {
    return runLegacyRequest(
      async () => {
        const params = getParams();
        // staleTime 0: every search refetches, like legacy.
        const teams = await queryClient.query(
          recentTeamsQuery(client, recentTeamsRequest(params)),
        );
        shown = { params, teams, loadedAt: now() };
        for (const listener of listeners) listener();
        return params;
      },
      (params) => ({
        search: teamSearchUrlParams(params),
        hash: "#search-team",
      }),
    );
  }

  return {
    showUrl: (search) => run(() => parseTeamSearchParams(search)),
    showForm: (fields) => run(() => parseTeamSearchForm(fields)),
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
