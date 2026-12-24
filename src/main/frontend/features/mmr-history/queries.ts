import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import type {
  TeamFormat,
  TeamHistoryHistoryColumn,
} from "../../core/domain/enums";
import { currentSeasonId } from "../../core/domain/seasons";
import type { QueryDefinition } from "../../core/queries/query";
import { seasonsQuery } from "../../core/queries/seasons";
import {
  teamHistoriesQuery,
  teamHistorySummariesQuery,
} from "../../core/queries/teamHistories";
import { legacyUidTeamsQuery } from "../../core/queries/teams";
import { DAY_MILLIS, SYSTEM_CLOCK } from "../../core/time/clock";
import {
  COMPLETE_HISTORY_COLUMNS,
  completePoints,
  toTeamHistoryData,
  type CompletePoints,
  type TeamHistoryData,
} from "./model/history";
import { SUMMARY_COLUMNS, summaryRows, type SummaryRow } from "./model/summary";

/** The teams of a section. */
export interface MmrQueueData {
  readonly legacyUids: readonly string[];
  /**
   * Chart and table names by legacy uid (legacy `getTeamNameFn`). Histories
   * or summaries of other uids fail their part of the load.
   */
  readonly teamNames: ReadonlyMap<string, string>;
  /** Region of the season and patch marks. */
  readonly region: string;
  /** The character tab's team format; none for team MMR history. */
  readonly queue?: TeamFormat | undefined;
  /**
   * When the view the teams belong to was opened (epoch millis): every open
   * loads them again, once. Without it they're loaded again whenever other
   * teams were shown.
   */
  readonly openedAt?: number | undefined;
}

/** A history or summary of a team the section has no name for. */
export class UnknownTeamError extends Error {
  constructor(legacyUids: readonly string[]) {
    super(`No team for teamLegacyUid: ${legacyUids.join(", ")}`);
    this.name = "UnknownTeamError";
  }
}

export interface MmrHistories {
  /** Epoch millis; both null for all time. */
  readonly from: number | null;
  readonly to: number | null;
  /** Epoch millis. */
  readonly loadedAt: number;
  readonly histories: readonly TeamHistoryData[];
}

/**
 * Histories of the teams.
 *
 * @param depth days up to the load; null for all time
 */
export function mmrHistoriesQuery(
  client: ApiClient,
  { legacyUids, teamNames }: MmrQueueData,
  depth: number | null,
  columns: readonly TeamHistoryHistoryColumn[],
): QueryDefinition<MmrHistories> {
  return {
    queryKey: [
      "mmr-history",
      legacyUids,
      depth,
      columns.map((column) => column.fullName),
    ],
    queryFn: async () => {
      const loadedAt = SYSTEM_CLOCK.now();
      const range = depthRange(depth, loadedAt);
      const histories = toTeamHistoryData(
        await teamHistoriesQuery(
          client,
          { legacyUids, ...range },
          columns,
        ).queryFn(),
      );
      requireTeamNames(histories, teamNames);
      return { ...range, loadedAt, histories };
    },
  };
}

/** Summaries of the teams, see {@link mmrHistoriesQuery}. */
export function mmrSummariesQuery(
  queryClient: QueryClient,
  client: ApiClient,
  applicationVersion: string,
  { legacyUids, teamNames }: MmrQueueData,
  depth: number | null,
): QueryDefinition<readonly SummaryRow[]> {
  return {
    queryKey: ["mmr-history-summaries", legacyUids, depth],
    queryFn: async () => {
      const range = depthRange(depth, SYSTEM_CLOCK.now());
      const currentTeams = async () => {
        const season = currentSeasonId(
          await queryClient.query({
            ...seasonsQuery(client, applicationVersion),
            staleTime: Infinity,
          }),
        );
        if (season === null) throw new Error("No current season");
        return legacyUidTeamsQuery(client, legacyUids, season).queryFn();
      };
      const [summaries, teams] = await Promise.all([
        teamHistorySummariesQuery(
          client,
          { legacyUids, ...range },
          SUMMARY_COLUMNS,
        ).queryFn(),
        currentTeams(),
      ]);
      const rows = summaryRows(summaries, teams);
      requireTeamNames(rows, teamNames);
      return rows;
    },
  };
}

/**
 * A year's points with every column, for the tooltips of a loaded history.
 *
 * @param loadedAt the history's; a newer one can have new points
 */
export function completeYearQuery(
  client: ApiClient,
  legacyUids: readonly string[],
  loadedAt: number,
  year: number,
): QueryDefinition<CompletePoints> {
  return {
    queryKey: ["mmr-history-complete", legacyUids, loadedAt, year],
    queryFn: async () =>
      completePoints(
        toTeamHistoryData(
          await teamHistoriesQuery(
            client,
            {
              legacyUids,
              from: new Date(year, 0).getTime(),
              to: new Date(year + 1, 0).getTime(),
            },
            COMPLETE_HISTORY_COLUMNS,
          ).queryFn(),
        ),
      ),
  };
}

function depthRange(
  depth: number | null,
  now: number,
): Pick<MmrHistories, "from" | "to"> {
  return depth === null
    ? { from: null, to: null }
    : { from: now - depth * DAY_MILLIS, to: now };
}

// Legacy threw naming them; a loud failure instead of a silent fallback.
function requireTeamNames(
  loaded: readonly { readonly legacyUid: string }[],
  teamNames: ReadonlyMap<string, string>,
): void {
  const unknown = loaded
    .map(({ legacyUid }) => legacyUid)
    .filter((legacyUid) => !teamNames.has(legacyUid));
  if (unknown.length > 0) throw new UnknownTeamError(unknown);
}
