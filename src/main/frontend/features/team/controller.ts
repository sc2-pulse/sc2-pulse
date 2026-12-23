import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { recentTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import type { AppNavigation } from "../../core/services/navigation";
import type { RunRequest } from "../../core/services/requests";
import {
  parseTeamSearchForm,
  parseTeamSearchParams,
  recentTeamsRequest,
  teamSearchUrlParams,
  type TeamSearchParams,
} from "./model";

/** The team search's route (plan §11.1). */
export const TEAM_SEARCH_PATH = "/search/teams";

export interface TeamSearchResult {
  readonly params: TeamSearchParams;
  /** In server order; the tab sorts them. */
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The shown team search, from the route's URL or the form. Invalid
 * parameters are shown as an error, without a request.
 */
export interface TeamSearchController {
  /**
   * The route's URL: searches it, unless it's the shown search or the URL
   * has no search (the bare route shows the form only). A failed URL shows
   * no result.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  /** The form's fields, then their URL. */
  readonly showForm: (fields: URLSearchParams) => Promise<void>;
  readonly getShown: () => TeamSearchResult | null;
  readonly subscribe: (listener: () => void) => () => void;
}

export interface TeamSearchControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly now: () => number;
  readonly runRequest: RunRequest;
  readonly navigation: AppNavigation;
}

const searchUrl = (params: TeamSearchParams) =>
  teamSearchUrlParams(params).toString();

export function createTeamSearchController({
  queryClient,
  client,
  now,
  runRequest,
  navigation,
}: TeamSearchControllerOptions): TeamSearchController {
  let shown: TeamSearchResult | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();

  function update(next: TeamSearchResult | null): void {
    shown = next;
    for (const listener of listeners) listener();
  }

  // Searches and shows the result; false if it was superseded.
  async function load(params: TeamSearchParams): Promise<boolean> {
    const current = ++loads;
    // staleTime 0: every search refetches, like legacy.
    const teams = await queryClient.query(
      recentTeamsQuery(client, recentTeamsRequest(params)),
    );
    if (current !== loads) return false;
    update({ params, teams, loadedAt: now() });
    return true;
  }

  return {
    showUrl: async (search) => {
      if (!search.has("queue") && !search.has("league")) return;
      // Drops older loads: the URL is the newest request.
      loads++;
      const request = runRequest(async () => {
        const params = parseTeamSearchParams(search);
        if (shown === null || searchUrl(params) !== searchUrl(shown.params))
          await load(params);
      });
      const current = loads;
      // A failed URL shows no result, not the previous one's.
      if (!(await request) && current === loads) update(null);
    },
    showForm: async (fields) => {
      const recordUrl = navigation.prepareShow();
      await runRequest(async () => {
        const params = parseTeamSearchForm(fields);
        if (await load(params))
          recordUrl(TEAM_SEARCH_PATH, teamSearchUrlParams(params));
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
