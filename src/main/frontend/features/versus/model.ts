// The versus view (legacy `VersusUtil`): two groups of clans and teams, their
// summary and matches against each other.

import type { PageHead } from "../../core/domain/pageHead";
import { teamLegacyUid, teamName } from "../../core/domain/teams";
import type { VersusParams } from "../../core/domain/versus";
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
 * "VS", the second group's.
 */
export function versusTitle(versus: Versus): string {
  return [
    ...versus.clansGroup1.map(clanTag),
    ...versus.teamsGroup1.map((team) => teamName(team, false)),
    "VS",
    ...versus.clansGroup2.map(clanTag),
    ...versus.teamsGroup2.map((team) => teamName(team, false)),
  ].join(" ");
}

/**
 * A side has no clans or teams: the server's 404, the not-found view (plan
 * §11.4 D3).
 */
export function isMissingVersus(versus: Versus): boolean {
  return (
    (versus.clansGroup1.length === 0 && versus.teamsGroup1.length === 0) ||
    (versus.clansGroup2.length === 0 && versus.teamsGroup2.length === 0)
  );
}

/** Items in the order of their keys in `order`; others last, stable. */
function inUrlOrder<T, K>(
  items: readonly T[],
  key: (item: T) => K,
  order: readonly K[],
): T[] {
  const index = (item: T) => {
    const found = order.indexOf(key(item));
    return found < 0 ? order.length : found;
  };
  return [...items].sort((a, b) => index(a) - index(b));
}

/**
 * The versus page's head (plan §11.2), shared with the server (Java
 * `AppHeadTexts`): the title lists the clans and teams in the URL's order,
 * like the server, whose lookups don't keep the API's order.
 */
export function versusHead(versus: Versus, params: VersusParams): PageHead {
  const title = versusTitle({
    ...versus,
    clansGroup1: inUrlOrder(versus.clansGroup1, (c) => c.id, params.clan1),
    teamsGroup1: inUrlOrder(versus.teamsGroup1, teamLegacyUid, params.team1),
    clansGroup2: inUrlOrder(versus.clansGroup2, (c) => c.id, params.clan2),
    teamsGroup2: inUrlOrder(versus.teamsGroup2, teamLegacyUid, params.team2),
  });
  return { title, description: `Head-to-head matches of ${title}.` };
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
