import type { ApiClient } from "../../core/api/client";
import { teamName } from "../../core/domain/teams";
import type { QueryDefinition } from "../../core/queries/query";
import { lastTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import type { MmrHistoryController } from "../mmr-history";
import {
  parseTeamMmrParams,
  sortTeamsByRating,
  teamMmrUrlParams,
} from "./model";

/** The first element of the team history's query keys. */
export const TEAM_MMR_RESOURCE = "team-mmr";

export interface TeamMmrShown {
  readonly legacyUids: readonly string[];
  /** The last team of each uid, MMR descending; none if they don't exist. */
  readonly teams: readonly LadderTeam[];
  /** Epoch millis; "last played" is relative to it. */
  readonly loadedAt: number;
}

export function teamMmrShown(
  legacyUids: readonly string[],
  teams: readonly LadderTeam[],
  loadedAt: number,
): TeamMmrShown {
  return { legacyUids, teams: sortTeamsByRating(teams), loadedAt };
}

/**
 * The teams of the team history's URL.
 *
 * @throws InvalidUrlParamsError, or Error for a uid count outside 1-500
 */
export function teamMmrUrlQuery(
  client: ApiClient,
  search: URLSearchParams,
): QueryDefinition<TeamMmrShown> {
  const legacyUids = parseTeamMmrParams(search);
  const { queryFn } = lastTeamsQuery(client, legacyUids);
  return {
    queryKey: [TEAM_MMR_RESOURCE, uidsKey(legacyUids)],
    queryFn: async () =>
      teamMmrShown(legacyUids, await queryFn(), SYSTEM_CLOCK.now()),
  };
}

/**
 * Loads the teams' MMR history, unless it's the shown one (another tab of the
 * same teams). Never rejects: failures only mark their sections, like legacy.
 */
export async function loadTeamMmrHistory(
  mmrHistory: MmrHistoryController,
  { legacyUids, teams }: TeamMmrShown,
): Promise<void> {
  const shown = mmrHistory.getState().parameters?.queueData.legacyUids;
  if (shown !== undefined && uidsKey(shown) === uidsKey(legacyUids)) return;
  await mmrHistory.load({ legacyUids, teamNames: teamNames(teams) });
}

function uidsKey(legacyUids: readonly string[]): string {
  return teamMmrUrlParams(legacyUids).toString();
}

/** Legacy `TeamUtil.generateTeamName` by the teams' legacy uids. */
function teamNames(teams: readonly LadderTeam[]): Map<string, string> {
  return new Map(
    teams.flatMap((team) =>
      team.legacyUid == null ? [] : [[team.legacyUid, teamName(team)]],
    ),
  );
}
