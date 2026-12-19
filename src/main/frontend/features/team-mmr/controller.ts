import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import type { LadderPatch } from "../../core/domain/patches";
import { indexSeasons } from "../../core/domain/seasons";
import { teamName } from "../../core/domain/teams";
import { seasonsQuery } from "../../core/queries/seasons";
import { lastTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import type { RunRequest } from "../../core/services/requests";
import { TEAM_MMR_HISTORY } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import {
  createMmrHistoryController,
  historyEntryCount,
  type MmrHistoryController,
} from "../mmr-history";
import {
  parseTeamMmrParams,
  sortTeamsByRating,
  teamMmrDescription,
  teamMmrTitle,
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
 * and failed team requests show the error dialog; history failures only mark
 * their sections, like legacy.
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
  /** Legacy `generateTeamMmrTitle`, without the site name. */
  readonly title: () => string;
  /** Legacy `generateTeamMmrDescription`. */
  readonly description: () => string;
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

  const uidsUrl = (legacyUids: readonly string[]) =>
    teamMmrUrlParams(legacyUids).toString();

  return {
    showUrl: async (search) => {
      let legacyUids: string[];
      try {
        legacyUids = parseTeamMmrParams(search);
      } catch (error) {
        await runRequest(() =>
          Promise.reject(
            error instanceof Error ? error : new Error(String(error)),
          ),
        );
        return;
      }
      if (shown !== null && uidsUrl(legacyUids) === uidsUrl(shown.legacyUids))
        return;
      await runRequest(async () => {
        const teams = await queryClient.query({
          ...lastTeamsQuery(client, legacyUids),
          staleTime: 0,
        });
        shown = {
          legacyUids,
          teams: sortTeamsByRating(teams),
          loadedAt: now(),
        };
        for (const listener of listeners) listener();
        await mmrHistory.load({ legacyUids, teamNames: teamNames(teams) });
      });
    },
    getShown: () => shown,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    mmrHistory,
    title: () => teamMmrTitle(shown?.teams ?? []),
    description: () => {
      const histories = mmrHistory.getState().history?.shown ?? [];
      return teamMmrDescription(histories.length, historyEntryCount(histories));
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
