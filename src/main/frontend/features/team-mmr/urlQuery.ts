import type { ApiClient } from "../../core/api/client";
import { teamName, teamsRegion } from "../../core/domain/teams";
import type { QueryDefinition } from "../../core/queries/query";
import { lastTeamsQuery, type LadderTeam } from "../../core/queries/teams";
import { SYSTEM_CLOCK } from "../../core/time/clock";
import type { MmrQueueData } from "../mmr-history";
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

function uidsKey(legacyUids: readonly string[]): string {
  return teamMmrUrlParams(legacyUids).toString();
}

/** The shown teams' MMR history; named like legacy `TeamUtil.generateTeamName`. */
export function teamMmrQueueData(
  legacyUids: readonly string[],
  teams: readonly LadderTeam[],
): MmrQueueData {
  return {
    legacyUids,
    region: teamsRegion(teams),
    teamNames: new Map(
      teams.flatMap((team) =>
        team.legacyUid == null ? [] : [[team.legacyUid, teamName(team)]],
      ),
    ),
  };
}
