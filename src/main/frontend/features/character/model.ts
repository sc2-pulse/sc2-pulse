import { z } from "zod";
import {
  CHEATER_FLAG,
  RACE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
  type CheaterFlag,
  type Race,
  type Region,
  type TeamFormat,
  type TeamType,
} from "../../core/domain/enums";
import {
  convertFakeName,
  isFakeBattleTag,
  needToUnmaskName,
  unmaskName,
} from "../../core/domain/player";
import {
  TeamLegacyId,
  TeamLegacyIdEntry,
  TeamLegacyUid,
} from "../../core/domain/teamLegacyId";
import { integerParam, parseUrlParams } from "../../core/domain/urlParams";
import { parseIsoDate } from "../../core/time/isoDate";
import type {
  LadderProPlayer,
  LadderTeamMember,
} from "../../core/queries/characters";
import type {
  LadderEvidence,
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";

const CHARACTER_SCHEMA = z.object({
  id: integerParam.refine((id) => id > 0),
});

/**
 * The character id of a `?type=character&id=` link.
 *
 * @throws InvalidUrlParamsError for a missing or invalid id
 */
export function parseCharacterParams(search: URLSearchParams): number {
  return parseUrlParams(CHARACTER_SCHEMA, search).id;
}

/** The view's tab panes, legacy `#player-stats-<tab>` with their tab links. */
export const CHARACTER_TABS_ID = "player-stats-tabs";

/** Legacy `CharacterUtil.updateCharacterInfoName`: the modal title's parts. */
export interface CharacterTitle {
  /** The shown name; fake names are replaced by the character id. */
  readonly name: string | number;
  /** The in-game clan of a name shown as is; a group link. */
  readonly clan: { readonly id: number; readonly tag: string } | null;
  /** The pro team of an unmasked name. */
  readonly team: string | null;
  /** The discriminator ("#123") or, for unmasked names, the in-game name. */
  readonly additionalName: string;
  /** The in-game clan of an unmasked name; a group link. */
  readonly additionalClan: { readonly id: number; readonly tag: string } | null;
  readonly pro: boolean;
  readonly region: Region | undefined;
}

export function characterTitle(member: LadderTeamMember): CharacterTitle {
  const fullName = member.character.name;
  // Legacy substring semantics, also for names without a discriminator.
  const hashIndex = fullName.indexOf("#");
  const nameWithoutHash = fullName.substring(0, hashIndex);
  const clan =
    member.clan?.id != null && member.clan.tag !== ""
      ? { id: member.clan.id, tag: member.clan.tag }
      : null;
  const pro = member.proNickname != null && member.proNickname !== "";
  const region = REGION[member.character.region];
  if (
    !needToUnmaskName(
      nameWithoutHash,
      member.proNickname,
      member.account.battleTag,
    )
  )
    return {
      name: convertFakeName(member, nameWithoutHash),
      clan,
      team: null,
      additionalName: fullName.substring(hashIndex),
      additionalClan: null,
      pro,
      region,
    };
  const unmasked = unmaskName(member);
  return {
    name: convertFakeName(member, unmasked.unmaskedName),
    clan: null,
    team:
      unmasked.unmaskedTeam != null && unmasked.unmaskedTeam !== ""
        ? unmasked.unmaskedTeam
        : null,
    additionalName: fullName,
    additionalClan: clan,
    pro,
    region,
  };
}

/** Legacy `ElementUtil.generateCharacterTitle` without the tab title. */
export function characterPageTitle(title: CharacterTitle): string {
  const tag = (value: string | null | undefined) =>
    value == null ? "" : `[${value}]`;
  return (
    tag(title.clan?.tag) +
    tag(title.team) +
    String(title.name) +
    `(${tag(title.additionalClan?.tag)}${title.additionalName})`
  );
}

/**
 * Legacy `ElementUtil.generateCharacterDescription`. Legacy read the BattleTag
 * of the links tab, empty until it was shown.
 */
export function characterDescription(member: LadderTeamMember): string {
  const battleTag = isFakeBattleTag(member.account.battleTag)
    ? ""
    : (member.account.battleTag ?? "");
  return (
    `${String(characterTitle(member).name)}/${battleTag} career best MMR for ` +
    "all brackets/races, all seasons teams, mmr history, profile links. " +
    "Social media links, match history, personal info for pro players"
  );
}

/**
 * Legacy `CharacterUtil.createTopCharacterGroupIdParameters`: the pro player,
 * or the account if the member isn't one.
 */
export function characterGroupParams(
  member: LadderTeamMember,
): URLSearchParams {
  return new URLSearchParams(
    member.proId != null
      ? [["proPlayerId", String(member.proId)]]
      : [["accountId", String(member.account.id ?? "")]],
  );
}

/** Legacy `GroupUtil.fullUrlSearchParams` link of the group's ids. */
export function groupHref(
  contextPath: string,
  groupParams: URLSearchParams,
): string {
  return `${contextPath}/?type=group&m=1&${groupParams.toString()}#group-group`;
}

/** Legacy `CharacterUtil.getCheaterFlag` of the character's reports. */
export function reportsCheaterFlag(
  reports: readonly LadderPlayerCharacterReport[],
): CheaterFlag | null {
  if (reports.length === 0) return null;
  const confirmed = reports.filter((report) => report.report.status === true);
  if (confirmed.some((report) => report.report.restrictions))
    return CHEATER_FLAG.CHEATER;
  if (confirmed.some((report) => !report.report.restrictions))
    return CHEATER_FLAG.SUSPICIOUS;
  return CHEATER_FLAG.REPORTED;
}

/** Votes of an evidence for or against it. */
export function evidenceVotes(
  evidence: LadderEvidence,
  vote: boolean,
): readonly LadderEvidenceVote[] {
  return evidence.votes.filter((entry) => entry.vote.vote === vote);
}

/** The reports with an evidence's new votes (legacy `onEvidenceVote`). */
export function withEvidenceVotes(
  reports: readonly LadderPlayerCharacterReport[],
  votes: readonly LadderEvidenceVote[],
): readonly LadderPlayerCharacterReport[] {
  const evidenceId = votes[0]?.vote.evidenceId;
  if (evidenceId === undefined) return reports;
  return reports.map((report) =>
    report.evidence.some((evidence) => evidence.evidence.id === evidenceId)
      ? {
          ...report,
          evidence: report.evidence.map((evidence) =>
            evidence.evidence.id === evidenceId
              ? { ...evidence, votes: [...votes] }
              : evidence,
          ),
        }
      : report,
  );
}

/** Profile path of the character on community sites (`/region/realm/id`). */
export function profileSuffix(member: LadderTeamMember): string {
  const { region, realm, battlenetId } = member.character;
  return `/${String(REGION[region].code)}/${String(realm)}/${String(battlenetId)}`;
}

/** The pro player table (legacy `#pro-player-*` rows), rows with a value. */
export interface ProPlayerFields {
  readonly name: string | null;
  readonly birthday: Date | null;
  readonly country: string | null;
  readonly team: string | null;
  readonly earnings: number | null;
}

export function proPlayerFields(player: LadderProPlayer): ProPlayerFields {
  const proPlayer = player.proPlayer;
  const earnings = proPlayer?.earnings;
  return {
    name: proPlayer?.name ?? null,
    birthday:
      proPlayer?.birthday == null ? null : parseIsoDate(proPlayer.birthday),
    country: proPlayer?.country ?? null,
    team: player.proTeam?.name ?? null,
    earnings: earnings != null && earnings > 0 ? earnings : null,
  };
}

/** Team formats of the MMR tab's filter (legacy `#mmr-queue-filter`). */
export const MMR_QUEUES: readonly TeamFormat[] = [
  TEAM_FORMAT._1V1,
  TEAM_FORMAT._2V2,
  TEAM_FORMAT._3V3,
  TEAM_FORMAT._4V4,
];

/** Legacy `MmrHistory.ALL_RACE`: the name of a team without a race. */
export const ALL_RACE_NAME = "all";

/**
 * Legacy `CharacterUtil.getCharacterMmrQueueData`: 1v1 teams of every race,
 * otherwise the character's random team; named by race.
 */
export function characterMmrQueueData(
  member: LadderTeamMember,
  queue: TeamFormat,
): {
  legacyUids: readonly string[];
  teamNames: ReadonlyMap<string, string>;
  queue: TeamFormat;
} {
  const { region, realm, battlenetId } = member.character;
  const uid = (teamType: TeamType, race: Race | null) =>
    new TeamLegacyUid(
      queue,
      teamType,
      REGION[region],
      new TeamLegacyId([new TeamLegacyIdEntry(realm, battlenetId, race)]),
    ).toPulseString();
  const teams: (readonly [string, string])[] =
    queue === TEAM_FORMAT._1V1
      ? Object.values(RACE).map((race) => [
          uid(TEAM_TYPE.ARRANGED, race),
          race.name,
        ])
      : [[uid(TEAM_TYPE.RANDOM, null), ALL_RACE_NAME]];
  return {
    legacyUids: teams.map(([legacyUid]) => legacyUid),
    teamNames: new Map(teams),
    queue,
  };
}

/** The race of a one-character team's legacy uid, null for none. */
export function legacyUidRace(legacyUid: string): Race | null {
  const entries = TeamLegacyUid.fromPulseString(legacyUid).legacyId.entries;
  return entries.length === 1 ? (entries[0]?.race ?? null) : null;
}
