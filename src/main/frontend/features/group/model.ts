// The group view's pure logic (legacy GroupUtil.js).

import {
  CLAN_MEMBER_EVENT_TYPE,
  LOADING_STATUS,
  SOCIAL_MEDIA,
  type ClanMemberEventType,
  type LoadingStatus,
  type SocialMedia,
} from "../../core/domain/enums";
import { enumOfName } from "../../core/domain/enumUtil";
import type { GroupIds } from "../../core/domain/group";
import type { PageHead } from "../../core/domain/pageHead";
import { isFakeBattleTag, unmaskName } from "../../core/domain/player";
import type {
  ExternalLinkResolveResult,
  LadderDistinctCharacter,
  LadderProPlayer,
} from "../../core/queries/characters";
import type {
  CharacterLinkType,
  ClanHistoryPage,
  GroupEntities,
} from "../../core/queries/group";
import type { IsMainParticipant } from "../matches";

type Account = NonNullable<GroupEntities["accounts"]>[number];
type Clan = NonNullable<GroupEntities["clans"]>[number];

/** Legacy `ClanUtil.generateClanName(clan, true)`. */
export function clanName(clan: Clan): string {
  return `[${clan.tag}]` + (clan.name ? ` ${clan.name}` : "");
}

/** Legacy `CharacterUtil.renderLadderProPlayer`: `[team]nickname`. */
export function proPlayerName(player: LadderProPlayer): string {
  const shortName = player.proTeam?.shortName;
  return (
    (player.proTeam != null ? `[${shortName ?? "null"}]` : "") +
    (player.proPlayer?.nickname ?? "")
  );
}

/** Legacy `CharacterUtil.renderAccount`: the BattleTag, the id if it's fake. */
export function accountName(account: Account): string {
  return isFakeBattleTag(account.battleTag)
    ? String(account.id ?? "")
    : account.battleTag;
}

/**
 * Legacy `GroupUtil.createHeaderText`: the first clan, pro player, account or
 * character, `(+N)` for the other entities; empty for an empty group.
 */
export function groupHeaderText(entities: GroupEntities): string {
  const clans = entities.clans ?? [];
  const proPlayers = entities.proPlayers ?? [];
  const accounts = entities.accounts ?? [];
  const characters = entities.characters ?? [];
  const [clan] = clans;
  const [proPlayer] = proPlayers;
  const [account] = accounts;
  const [character] = characters;
  let text = "";
  if (clan !== undefined) text = clanName(clan);
  else if (proPlayer !== undefined) text = proPlayerName(proPlayer);
  else if (account !== undefined) text = accountName(account);
  else if (character !== undefined)
    text = unmaskName(character.members).unmaskedName;
  const others =
    clans.length + proPlayers.length + accounts.length + characters.length - 1;
  return others > 0 ? `${text}(+${String(others)})` : text;
}

/**
 * None of the group's entities exist: the server's 404, the not-found view
 * (plan §11.4 D3).
 */
export function isEmptyGroupEntities(entities: GroupEntities): boolean {
  return (
    (entities.characters ?? []).length === 0 &&
    (entities.clans ?? []).length === 0 &&
    (entities.proPlayers ?? []).length === 0 &&
    (entities.accounts ?? []).length === 0
  );
}

/**
 * The group page's head (plan §11.2), shared with the server (Java
 * `AppHeadTexts`): "<group> - <tab title>".
 */
export function groupHead(entities: GroupEntities, tabTitle: string): PageHead {
  const header = groupHeaderText(entities);
  return {
    title: `${header} - ${tabTitle}`,
    description: `Characters, teams, matches, clan history and links of ${header}.`,
  };
}

/**
 * Legacy `GroupUtil.isMainMatchParticipant`: members of the group's clans and
 * the group's characters; unknown participants never.
 */
export function isMainGroupParticipant(ids: GroupIds): IsMainParticipant {
  const clanIds = new Set(ids.clanId);
  const characterIds = new Set(ids.characterId);
  return (participant) => {
    if (participant.kind === "unknown") return false;
    const { member } = participant;
    const clanId = member.clan?.id;
    const characterId = member.character.id;
    return (
      (clanId != null && clanIds.has(clanId)) ||
      (characterId != null && characterIds.has(characterId))
    );
  };
}

// Links tab (legacy GroupUtil.LINK_OPERATIONS).

/** A link type of the Links tab and its limit of active characters (-1: none). */
export interface GroupLinkOperation {
  readonly type: SocialMedia;
  /** The type's API name. */
  readonly linkType: CharacterLinkType;
  readonly activeCharactersMax: number;
  /** The combined link is `<baseUserUrl>/<sorted profile ids>`. */
  readonly baseUserUrl: string;
}

/** Legacy `GroupUtil.LINK_OPERATIONS`. */
export const GROUP_LINK_OPERATIONS: readonly GroupLinkOperation[] = [
  {
    type: SOCIAL_MEDIA.REPLAY_STATS,
    linkType: "REPLAY_STATS",
    activeCharactersMax: 20,
    baseUserUrl: SOCIAL_MEDIA.REPLAY_STATS.baseUserUrl,
  },
];

/** A link type's result. */
export interface GroupLinkResult {
  readonly type: SocialMedia;
  /** Complete, or error for failed link types and exceeded limits. */
  readonly status: LoadingStatus;
  /** Shown in the error list. */
  readonly errors: readonly string[];
  /** The combined link of the group's characters; null without links. */
  readonly url: string | null;
  /** Active characters without a profile of the type. */
  readonly missing: readonly LadderDistinctCharacter[];
  /** Inactive characters left out to meet the limit. */
  readonly excluded: readonly LadderDistinctCharacter[];
}

/**
 * Legacy `GroupUtil.updateLinks` order: by current, then previous season
 * games, then total games, descending.
 */
export function sortLinkCharacters(
  characters: readonly LadderDistinctCharacter[],
): LadderDistinctCharacter[] {
  return [...characters].sort(
    (a, b) =>
      (b.currentStats.gamesPlayed ?? 0) - (a.currentStats.gamesPlayed ?? 0) ||
      (b.previousStats.gamesPlayed ?? 0) - (a.previousStats.gamesPlayed ?? 0) ||
      (b.totalGamesPlayed ?? 0) - (a.totalGamesPlayed ?? 0),
  );
}

function hasSeasonRating(character: LadderDistinctCharacter): boolean {
  return (
    character.currentStats.rating != null ||
    character.previousStats.rating != null
  );
}

/**
 * Legacy `GroupUtil.getActiveCharacters`: the sorted characters up to the
 * limit if the rest have no rating this or last season; null otherwise.
 */
export function activeLinkCharacters(
  sorted: readonly LadderDistinctCharacter[],
  activeCharactersMax: number,
): readonly LadderDistinctCharacter[] | null {
  if (activeCharactersMax === -1 || sorted.length <= activeCharactersMax)
    return sorted;
  const firstExcluded = sorted[activeCharactersMax];
  return firstExcluded !== undefined && !hasSeasonRating(firstExcluded)
    ? sorted.slice(0, activeCharactersMax)
    : null;
}

/** Legacy `GroupUtil.getLinksFromCharacters`' limit error. */
export function activeLimitResult(
  operation: GroupLinkOperation,
  sorted: readonly LadderDistinctCharacter[],
): GroupLinkResult {
  const active = sorted.findLastIndex(hasSeasonRating) + 1 || sorted.length;
  return {
    type: operation.type,
    status: LOADING_STATUS.ERROR,
    errors: [
      `Active profile limit exceeded(${String(active)}/${String(operation.activeCharactersMax)})`,
    ],
    url: null,
    missing: [],
    excluded: [],
  };
}

/**
 * Legacy `groupLinkData`, `calculateMissingCharacters` and the REPLAY_STATS
 * `generate`: one link with every character's profile id (sorted), unless a
 * request failed or no profile exists.
 */
export function linkResult(
  operation: GroupLinkOperation,
  results: readonly ExternalLinkResolveResult[],
  sorted: readonly LadderDistinctCharacter[],
  active: readonly LadderDistinctCharacter[],
): GroupLinkResult {
  const failed = results.some(
    (result) => (result.failedTypes?.length ?? 0) > 0,
  );
  const links = results.flatMap((result) => result.links ?? []);
  const linked = new Set(
    results
      .filter((result) => (result.links?.length ?? 0) > 0)
      .map((result) => result.playerCharacterId),
  );
  const profileIds = links
    .map((link) => encodeURIComponent(link.relativeUrl))
    .sort();
  return {
    type: operation.type,
    status: failed ? LOADING_STATUS.ERROR : LOADING_STATUS.COMPLETE,
    errors: [],
    url:
      failed || links.length === 0
        ? null
        : `${operation.baseUserUrl}/${profileIds.join(",")}`,
    missing: active.filter(
      (character) => !linked.has(character.members.character.id ?? -1),
    ),
    excluded: sorted.slice(active.length),
  };
}

// Clan tab (legacy ClanUtil.updateClanHistoryTable).

type ClanHistory = NonNullable<ClanHistoryPage["result"]>;
type ClanMemberEvent = NonNullable<ClanHistory["events"]>[number];

/** A clan membership event with its character and clan. */
export interface ClanHistoryRow {
  readonly event: ClanMemberEvent;
  readonly type: ClanMemberEventType;
  readonly character: LadderDistinctCharacter;
  readonly clan: Clan;
}

/**
 * The page's events with their characters and clans. A missing one fails the
 * page (legacy threw a TypeError while rendering).
 */
export function clanHistoryRows(history: ClanHistory): ClanHistoryRow[] {
  const characters = new Map(
    (history.characters ?? []).map((character) => [
      character.members.character.id,
      character,
    ]),
  );
  const clans = new Map((history.clans ?? []).map((clan) => [clan.id, clan]));
  return (history.events ?? []).map((event) => {
    const character = characters.get(event.playerCharacterId);
    const clan = clans.get(event.clanId);
    if (character === undefined)
      throw new Error(
        `No character ${String(event.playerCharacterId)} in the clan history`,
      );
    if (clan === undefined)
      throw new Error(`No clan ${String(event.clanId)} in the clan history`);
    return {
      event,
      type: enumOfName(event.type, CLAN_MEMBER_EVENT_TYPE),
      character,
      clan,
    };
  });
}
