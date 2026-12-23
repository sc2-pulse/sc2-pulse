import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import { viewHead, type PageHead } from "../../core/domain/pageHead";
import type { LadderPatch } from "../../core/domain/patches";
import { indexSeasons } from "../../core/domain/seasons";
import { teamName } from "../../core/domain/teams";
import { seasonsQuery } from "../../core/queries/seasons";
import { seededStaleTime } from "../../core/queries/seeds";
import { lastTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import type { RunRequest } from "../../core/services/requests";
import { TEAM_MMR_HISTORY } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import {
  createMmrHistoryController,
  type MmrHistoryController,
} from "../mmr-history";
import {
  parseTeamMmrParams,
  sortTeamsByRating,
  teamMmrHead,
  teamMmrUrlParams,
} from "./model";

export interface TeamMmrShown {
  readonly legacyUids: readonly string[];
  /** The last team of each uid, MMR descending. */
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

/**
 * The team MMR history (legacy `TeamUtil.updateTeamMmr`), the route
 * `/team/history[/{tab}]`: the teams, then their MMR history. Invalid links
 * and failed team requests show the error dialog and no teams; history
 * failures only mark their sections, like legacy.
 */
export interface TeamMmrController {
  /**
   * The route's teams: loads them unless they are the shown ones. Never
   * rejects.
   */
  readonly showUrl: (search: URLSearchParams) => Promise<void>;
  readonly getShown: () => TeamMmrShown | null;
  readonly subscribe: (listener: () => void) => () => void;
  readonly mmrHistory: MmrHistoryController;
  /**
   * The page's title (legacy `generateTeamMmrTitle`) and description of
   * the URL's teams, the not-found texts if there are none; null until
   * they're loaded.
   *
   * @param search the route's search
   */
  readonly head: (search: URLSearchParams) => PageHead | null;
  /**
   * The route's teams were loaded and there are none (the not-found view,
   * plan §11.4 D3).
   */
  readonly isMissing: (search: URLSearchParams) => boolean;
}

export interface TeamMmrControllerOptions {
  readonly queryClient: QueryClient;
  readonly client: ApiClient;
  readonly settings: SettingsStore;
  readonly applicationVersion: string;
  readonly now: () => number;
  /** Game patches (a `PatchCache`) for the chart marks. */
  readonly loadPatches: () => Promise<readonly LadderPatch[]>;
  /** Failures with a place on the page (a section's ×). */
  readonly reportError: (error: Error) => void;
  /** The error dialog. */
  readonly showError: (error: Error) => void;
  readonly runRequest: RunRequest;
}

export function createTeamMmrController({
  queryClient,
  client,
  settings,
  applicationVersion,
  now,
  loadPatches,
  reportError,
  showError,
  runRequest,
}: TeamMmrControllerOptions): TeamMmrController {
  let shown: TeamMmrShown | null = null;
  // Loads started; a result of an older one is dropped.
  let loads = 0;
  const listeners = new Set<() => void>();
  const mmrHistory = createMmrHistoryController({
    queryClient,
    client,
    settings,
    keys: TEAM_MMR_HISTORY,
    now,
    currentSeason: async () => {
      const seasons = await queryClient.query({
        ...seasonsQuery(client, applicationVersion),
        staleTime: Infinity,
      });
      const season = indexSeasons(seasons).seasons[0]?.pulseSeasonId;
      if (season != null) return season;
      const error = new Error("No current season");
      reportError(error);
      throw error;
    },
    reportError,
    loadPatches,
    showError,
  });

  // The route's teams failed to load: the shown ones aren't the URL's.
  function clearShown(): void {
    shown = null;
    mmrHistory.reset();
    for (const listener of listeners) listener();
  }

  const uidsUrl = (legacyUids: readonly string[]) =>
    teamMmrUrlParams(legacyUids).toString();

  // The shown teams if they're the route's.
  function shownFor(search: URLSearchParams): TeamMmrShown | null {
    if (shown === null) return null;
    try {
      return uidsUrl(parseTeamMmrParams(search)) === uidsUrl(shown.legacyUids)
        ? shown
        : null;
    } catch {
      return null;
    }
  }

  return {
    showUrl: async (search) => {
      // Drops older loads: the URL is the newest request.
      const current = ++loads;
      let legacyUids: string[];
      try {
        legacyUids = parseTeamMmrParams(search);
      } catch (error) {
        clearShown();
        await runRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      if (shown !== null && uidsUrl(legacyUids) === uidsUrl(shown.legacyUids))
        return;
      const isLoaded = await runRequest(async () => {
        const query = lastTeamsQuery(client, legacyUids);
        const teams = await queryClient.query({
          ...query,
          staleTime: seededStaleTime(queryClient, query.queryKey),
        });
        if (current !== loads) return;
        shown = {
          legacyUids,
          teams: sortTeamsByRating(teams),
          loadedAt: now(),
        };
        for (const listener of listeners) listener();
        await mmrHistory.load({ legacyUids, teamNames: teamNames(teams) });
      });
      if (!isLoaded && current === loads) clearShown();
    },
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mmrHistory,
    isMissing: (search) => shownFor(search)?.teams.length === 0,
    head: (search) => {
      const teams = shownFor(search)?.teams;
      if (teams === undefined) return null;
      return teams.length === 0 ? viewHead("not-found") : teamMmrHead(teams);
    },
  };
}

/** Legacy `TeamUtil.generateTeamName` by the teams' legacy uids. */
function teamNames(teams: readonly LadderTeam[]): Map<string, string> {
  return new Map(
    teams.flatMap((team) =>
      team.legacyUid == null ? [] : [[team.legacyUid, teamName(team)]],
    ),
  );
}
