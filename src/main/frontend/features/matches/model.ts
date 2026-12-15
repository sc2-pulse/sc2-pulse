// The match list (legacy MatchUtil.js): matches with one row per team,
// shared by the VOD search and, later, the character, group and versus views.

import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import { TEAM_FORMAT } from "../../core/domain/enums";
import { findEnumOfName } from "../../core/domain/enumUtil";
import { teamLegacyUid } from "../../core/domain/teams";
import type {
  LadderMatch,
  LadderMatchParticipant,
} from "../../core/queries/matches";
import type { LadderTeam } from "../../core/queries/teams";

type LadderTeamMember = NonNullable<LadderTeam["members"]>[number];
export type MatchDecision = LadderMatchParticipant["participant"]["decision"];

/**
 * A match participant as the views' main participant predicate sees it
 * (legacy `isMainParticipant`: a `{team, member}` or a character id).
 */
export type MatchParticipantRef =
  | {
      readonly kind: "member";
      readonly team: MatchTeam;
      readonly member: LadderTeamMember;
    }
  | { readonly kind: "unknown"; readonly characterId: number };

export type IsMainParticipant = (participant: MatchParticipantRef) => boolean;

/** A team of a match: the team (or its state at the match) and the match. */
export interface MatchTeam {
  readonly team: LadderTeam;
  /** The team's first participant (legacy `team.matchParticipant`). */
  readonly participant: LadderMatchParticipant;
}

export type MatchRow =
  | {
      readonly kind: "team";
      readonly team: LadderTeam;
      readonly decision: MatchDecision;
      /** Shown in historical mode only; null without a change. */
      readonly ratingChange: number | null;
      /** The team of the view's main participant (bold, no versus link). */
      readonly main: boolean;
      /** Versus link to this team from the main team; null without one. */
      readonly versusParams: URLSearchParams | null;
      readonly vod: { readonly url: string; readonly subOnly: boolean } | null;
    }
  | {
      /** A participant without a team (unknown team, legacy alternative data). */
      readonly kind: "unknown";
      readonly characterId: number;
      readonly decision: MatchDecision;
      readonly main: boolean;
    };

export interface MatchView {
  readonly match: LadderMatch;
  /** Legacy `MatchUtil.generateMatchLengthString`, e.g. "12m"; may be empty. */
  readonly length: string;
  readonly rows: readonly MatchRow[];
}

const ALL_MATCH_TYPES = "all";

/**
 * A team participant without its team state at the match. The API always
 * sends one (a foreign key ties the participant's team to the state), so the
 * response is broken.
 */
export class MissingTeamStateError extends Error {
  constructor({
    matchId,
    playerCharacterId,
  }: LadderMatchParticipant["participant"]) {
    super(
      `No team state of character ${String(playerCharacterId)} in match ` +
        String(matchId),
    );
    this.name = "MissingTeamStateError";
  }
}

/** @throws MissingTeamStateError */
function stateAtMatch(participant: LadderMatchParticipant) {
  const snapshot = participant.teamState;
  const state = snapshot?.teamState;
  const league = snapshot?.league;
  if (state == null || league == null)
    throw new MissingTeamStateError(participant.participant);
  return { state, league, tier: snapshot?.tier ?? null };
}

/**
 * Checks that every team participant has its team state; loaders check
 * responses, so a broken one is reported like a failed request.
 *
 * @throws MissingTeamStateError
 */
export function checkTeamStates(matches: readonly LadderMatch[]): void {
  for (const match of matches)
    for (const participant of match.participants)
      if (participant.team != null) stateAtMatch(participant);
}

/**
 * Legacy `TeamUtil.createTeamFromSnapshot`: the team as it was at the match.
 * Ranks, rating and wins come from the state; team counts stay current.
 *
 * @throws MissingTeamStateError
 */
export function teamAtMatch(
  team: LadderTeam,
  participant: LadderMatchParticipant,
): LadderTeam {
  const { state, league, tier } = stateAtMatch(participant);
  // Legacy kept the current wins and losses without state wins (0 too).
  const record =
    state.wins == null || state.wins === 0
      ? { wins: team.wins, losses: team.losses }
      : { wins: state.wins, losses: state.games - state.wins };
  return {
    ...team,
    ...record,
    rating: state.rating,
    globalRank: state.globalRank ?? null,
    regionRank: state.regionRank ?? null,
    leagueRank: state.leagueRank ?? null,
    league,
    tierType: tier,
    lastPlayed: state.dateTime,
  };
}

/**
 * Legacy `MatchUtil.updateMatchTable` and `decorateTeams`: participants by
 * decision (descending), one row per team, unknown participants as their
 * own rows.
 *
 * @param versusMatchType the match type of versus links ("all" for any)
 */
export function matchViews(
  matches: readonly LadderMatch[],
  isMainParticipant: IsMainParticipant,
  historical: boolean,
  versusMatchType: string,
): MatchView[] {
  return matches.map((match, index) => ({
    match,
    length: matchLength(matches, index),
    rows: matchRows(match, isMainParticipant, historical, versusMatchType),
  }));
}

type Entry =
  | { readonly kind: "team"; readonly matchTeam: MatchTeam }
  | { readonly kind: "unknown"; readonly participant: LadderMatchParticipant };

function matchRows(
  match: LadderMatch,
  isMainParticipant: IsMainParticipant,
  historical: boolean,
  versusMatchType: string,
): MatchRow[] {
  const participants = match.participants.toSorted((a, b) =>
    b.participant.decision.localeCompare(a.participant.decision),
  );
  // Consecutive participants of the same team are one team row.
  const entries: Entry[] = [];
  for (const participant of participants) {
    const team = participant.team;
    const last = entries.at(-1);
    if (team == null) entries.push({ kind: "unknown", participant });
    else if (
      last?.kind !== "team" ||
      last.matchTeam.participant.team?.id !== team.id
    )
      entries.push({
        kind: "team",
        matchTeam: {
          team: historical ? teamAtMatch(team, participant) : team,
          participant,
        },
      });
  }
  const mainTeam = entries.find(
    (entry) =>
      entry.kind === "team" &&
      (entry.matchTeam.team.members ?? []).some((member) =>
        isMainParticipant({ kind: "member", team: entry.matchTeam, member }),
      ),
  );
  return entries.map((entry): MatchRow => {
    if (entry.kind === "unknown") {
      const characterId = entry.participant.participant.playerCharacterId;
      return {
        kind: "unknown",
        characterId,
        decision: entry.participant.participant.decision,
        main: isMainParticipant({ kind: "unknown", characterId }),
      };
    }
    const { team, participant } = entry.matchTeam;
    const main = entry === mainTeam;
    return {
      kind: "team",
      team,
      decision: participant.participant.decision,
      ratingChange: historical
        ? (participant.participant.ratingChange ?? null)
        : null,
      main,
      versusParams:
        main || mainTeam?.kind !== "team"
          ? null
          : versusParams(mainTeam.matchTeam.team, team, versusMatchType),
      vod:
        participant.twitchVodUrl == null
          ? null
          : {
              url: participant.twitchVodUrl,
              subOnly: participant.subOnlyTwitchVod === true,
            },
    };
  });
}

/**
 * Legacy `MatchUtil.appendVersusLink` (without a versus link prefix):
 * `?type=versus&m=1`, the match type unless "all", the main team and the
 * other team.
 */
function versusParams(
  mainTeam: LadderTeam,
  team: LadderTeam,
  matchType: string,
): URLSearchParams {
  const params = new URLSearchParams([
    ["type", "versus"],
    ["m", "1"],
  ]);
  if (matchType !== "" && matchType !== ALL_MATCH_TYPES)
    params.append("matchType", matchType);
  params.append("team1", teamLegacyUid(mainTeam));
  params.append("team2", teamLegacyUid(team));
  return params;
}

/** Legacy `MatchUtil.getDecisionClass`. */
export function decisionClassName(decision: MatchDecision): string {
  return decision === "WIN"
    ? "bg-success-fade-1"
    : decision === "LOSS"
      ? "bg-danger-fade-1"
      : "bg-secondary-fade-1";
}

/** Legacy match type text: the Java name without underscores, e.g. "1V1". */
export function matchTypeText(match: LadderMatch): string {
  return match.match.type.replace(/_/g, "");
}

/**
 * Legacy `MatchUtil.generateMatchLengthString`: the recorded duration of
 * complete matches of a team format, otherwise the time since the next
 * (older) match minus the server's duration offset; empty if unknown.
 */
export function matchLength(
  matches: readonly LadderMatch[],
  index: number,
): string {
  const match = matches[index];
  if (match === undefined) return "";
  const format = findEnumOfName(matchTypeText(match), TEAM_FORMAT);
  const duration = match.match.duration;
  if (
    format !== undefined &&
    match.participants.length === format.memberCount * 2 &&
    duration != null &&
    duration !== 0
  )
    return `${String(Math.round(duration / 60))}m`;
  const seconds = sinceNextMatchSeconds(matches, index);
  return seconds === null ? "" : `${String(Math.round(seconds / 60))}m`;
}

/** Legacy `MatchUtil.calculateMatchLengthSeconds`; null if unknown. */
function sinceNextMatchSeconds(
  matches: readonly LadderMatch[],
  index: number,
): number | null {
  const match = matches[index];
  const next = matches[index + 1];
  if (match === undefined || next === undefined) return null;
  const seconds =
    (Date.parse(match.match.date) - Date.parse(next.match.date)) / 1000 -
    SERVER_CONSTANTS.matchDurationOffset;
  return seconds < 0 || seconds > SERVER_CONSTANTS.matchDurationMax
    ? null
    : seconds;
}
