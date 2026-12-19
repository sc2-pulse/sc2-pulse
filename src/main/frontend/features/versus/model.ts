// The versus view (legacy `VersusUtil`): two groups of clans and teams, their
// summary and matches against each other.

import { teamLegacyUid, teamName } from "../../core/domain/teams";
import type { Versus } from "../../core/queries/versus";
import type { IsMainParticipant } from "../matches";

/** The view's overlay id (legacy modal `#versus-modal`). */
export const VERSUS_MODAL_ID = "versus-modal";

/** Legacy `ClanUtil.generateClanName(clan)`. */
function clanTag(clan: { readonly tag: string }): string {
  return `[${clan.tag}]`;
}

/**
 * Legacy `VersusUtil.generateVersusTitle`: the first group's clans and teams,
 * "VS", the second group's; "Versus" before a versus.
 */
export function versusTitle(versus: Versus | null): string {
  if (versus === null) return "Versus";
  return [
    ...versus.clansGroup1.map(clanTag),
    ...versus.teamsGroup1.map((team) => teamName(team, false)),
    "VS",
    ...versus.clansGroup2.map(clanTag),
    ...versus.teamsGroup2.map((team) => teamName(team, false)),
  ].join(" ");
}

/**
 * Legacy `VersusUtil.updateVersusView`'s main participants: members of the
 * first group's clans and the first group's teams; unknown participants never.
 */
export function isMainVersusParticipant(versus: Versus): IsMainParticipant {
  const clanIds = new Set(versus.clansGroup1.map((clan) => clan.id));
  const teamUids = new Set(versus.teamsGroup1.map(teamLegacyUid));
  return (participant) => {
    if (participant.kind === "unknown") return false;
    const clanId = participant.member.clan?.id;
    return (
      (clanId != null && clanIds.has(clanId)) ||
      teamUids.has(teamLegacyUid(participant.team.team))
    );
  };
}
