import type {
  BufferGroup,
  EntityBufferState,
} from "../../core/buffer/entityBuffer";
import { groupIds, type GroupIds } from "../../core/domain/group";
import { teamLegacyUid } from "../../core/domain/teams";
import { matchTypesOfValue, type VersusParams } from "../../core/domain/versus";
import type { LadderTeam } from "../../core/queries/teams";

export function bufferedTeams(state: EntityBufferState): LadderTeam[] {
  return Array.from(state.teams.values(), (entry) => entry.item);
}

/**
 * Legacy `BufferUtil.updateVersusLink`: the teams' legacy uids and the
 * clans' ids by group, and the versus match type select's value. Null until
 * both groups have an item.
 */
export function bufferVersusParams(
  state: EntityBufferState,
  matchTypeValue: string,
): VersusParams | null {
  const teams: Record<BufferGroup, string[]> = { 1: [], 2: [] };
  const clans: Record<BufferGroup, number[]> = { 1: [], 2: [] };
  for (const { item, group } of state.teams.values())
    teams[group].push(teamLegacyUid(item));
  for (const [id, { group }] of state.clans) clans[group].push(id);
  const groupEmpty = (group: BufferGroup) =>
    teams[group].length === 0 && clans[group].length === 0;
  if (groupEmpty(1) || groupEmpty(2)) return null;
  return {
    clan1: clans[1],
    team1: teams[1],
    clan2: clans[2],
    team2: teams[2],
    matchType: matchTypesOfValue(matchTypeValue),
  };
}

/** Legacy `BufferUtil.updateGroupLink`: the clans' ids; null without clans. */
export function bufferGroupIds(state: EntityBufferState): GroupIds | null {
  if (state.clans.size === 0) return null;
  return groupIds({ clanId: [...state.clans.keys()] });
}

/**
 * Legacy `BufferUtil.updateGenericTeamLegacyUidLink`: `root` with the teams'
 * legacy uids; null without teams.
 */
export function teamToolHref(
  root: string,
  state: EntityBufferState,
): string | null {
  if (state.teams.size === 0) return null;
  const params = new URLSearchParams(
    bufferedTeams(state).map((team) => ["teamLegacyUid", teamLegacyUid(team)]),
  );
  return root + params.toString();
}

/** Legacy `BufferUtil.copyCharacterId`: every member's character id. */
export function characterIdsText(state: EntityBufferState): string {
  return bufferedTeams(state)
    .flatMap((team) => team.members ?? [])
    .map((member) => member.character.id)
    .join(",");
}

/** Legacy `BufferUtil.copyTeamLegacyUid`. */
export function teamLegacyUidsText(state: EntityBufferState): string {
  return bufferedTeams(state).map(teamLegacyUid).join(",");
}

/**
 * Legacy `BufferUtil.copyClanId`: the members' clans, then the buffered
 * clans; duplicates are kept.
 */
export function clanIdsText(state: EntityBufferState): string {
  const memberClanIds = bufferedTeams(state)
    .flatMap((team) => team.members ?? [])
    .flatMap((member) => (member.clan?.id == null ? [] : [member.clan.id]));
  return [...memberClanIds, ...state.clans.keys()].join(",");
}
