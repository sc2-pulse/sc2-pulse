// Team MMR history parameters, title and description, ported from legacy
// TeamUtil.js (`updateTeamMmr`, `generateTeamMmrTitle`,
// `generateTeamMmrDescription`).

import { z } from "zod";
import { viewHead, type PageHead } from "../../core/domain/pageHead";
import { teamName } from "../../core/domain/teams";
import { parseUrlParams } from "../../core/domain/urlParams";
import type { LadderTeam } from "../../core/queries/teams";

/** Legacy `MMR_HISTORY_TEAM_LEGACY_UID_COUNT_MAX`. */
export const TEAM_LEGACY_UID_COUNT_MAX = 500;

/** The server's `teamLegacyUid` pattern. */
const TEAM_LEGACY_UID = /^(201|202|203|204|206)-(0|1)-(1|2|3|5)-.+$/;

const URL_SCHEMA = z.object({
  teamLegacyUid: z.array(z.string().regex(TEAM_LEGACY_UID)),
});

/**
 * The teams of a team history link (`/team/history?teamLegacyUid=…`).
 *
 * @throws InvalidUrlParamsError for malformed uids; Error for a uid count
 * outside 1-500, with the legacy message
 */
export function parseTeamMmrParams(search: URLSearchParams): string[] {
  const { teamLegacyUid } = parseUrlParams(URL_SCHEMA, search, {
    arrays: ["teamLegacyUid"],
  });
  if (
    teamLegacyUid.length < 1 ||
    teamLegacyUid.length > TEAM_LEGACY_UID_COUNT_MAX
  )
    throw new Error(
      `Invalid teamLegacyUid count: ${String(teamLegacyUid.length)}, ` +
        `expected: 1-${String(TEAM_LEGACY_UID_COUNT_MAX)}`,
    );
  return teamLegacyUid;
}

export function teamMmrUrlParams(
  legacyUids: readonly string[],
): URLSearchParams {
  return new URLSearchParams(legacyUids.map((uid) => ["teamLegacyUid", uid]));
}

/** The team history route's parameter names. */
export const TEAM_MMR_URL_PARAMS: readonly string[] = Object.keys(
  URL_SCHEMA.shape,
);

/**
 * The team history route's URL in canonical form.
 *
 * @throws InvalidUrlParamsError, or Error for a uid count outside 1-500
 */
export function canonicalTeamMmrSearch(
  search: URLSearchParams,
): URLSearchParams {
  return teamMmrUrlParams(parseTeamMmrParams(search));
}

/** Legacy order: MMR descending. */
export function sortTeamsByRating(teams: readonly LadderTeam[]): LadderTeam[] {
  return [...teams].sort((a, b) => b.rating - a.rating);
}

const TITLE = "Team MMR history";
const TITLE_TEAMS_MAX = 3;

/** "1V1, Name(n, r) | ... | +2 team MMR history". */
export function teamMmrTitle(teams: readonly LadderTeam[]): string {
  if (teams.length === 0) return TITLE;
  const names = teams
    .slice(0, TITLE_TEAMS_MAX)
    .map((team) => teamName(team, false));
  const rest =
    names.length === teams.length
      ? ""
      : ` | +${String(teams.length - names.length)}`;
  return `${names.join(" | ")}${rest} team MMR history`;
}

/**
 * The team count of the shown teams, without the entry count (plan §11.2):
 * the server builds it from the teams only.
 */
export function teamMmrDescription(teamCount: number): string {
  if (teamCount === 0) return viewHead("team-mmr-history").description;
  return `Complete team MMR history, ${String(teamCount)} teams.`;
}

/**
 * The team history page's head (plan §11.2), shared with the server (Java
 * `AppHeadTexts`).
 *
 * @param teams the shown teams, {@link sortTeamsByRating}
 */
export function teamMmrHead(teams: readonly LadderTeam[]): PageHead {
  return {
    title: teamMmrTitle(teams),
    description: teamMmrDescription(teams.length),
  };
}
