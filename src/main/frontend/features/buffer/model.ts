import type {
  BufferGroup,
  EntityBufferState,
} from "../../core/buffer/entityBuffer";
import { groupIds, type GroupIds } from "../../core/domain/group";
import { teamLegacyUid } from "../../core/domain/teams";
import type { LadderTeam } from "../../core/queries/teams";

const ALL_MATCH_TYPES = "all";

export function bufferedTeams(state: EntityBufferState): LadderTeam[] {
  return Array.from(state.teams.values(), (entry) => entry.item);
}

/**
 * Legacy `BufferUtil.updateVersusLink`: `?type=versus&m=1` with the teams'
 * legacy uids and the clans' ids by group, and the versus match type unless
 * it's "all". Null until both groups have an item.
 */
export function versusUrlParams(
  state: EntityBufferState,
  matchType: string,
): URLSearchParams | null {
  const params = new URLSearchParams([
    ["type", "versus"],
    ["m", "1"],
  ]);
  const groups = new Set<BufferGroup>();
  for (const { item, group } of state.teams.values()) {
    params.append(`team${String(group)}`, teamLegacyUid(item));
    groups.add(group);
  }
  for (const [id, { group }] of state.clans) {
    params.append(`clan${String(group)}`, String(id));
    groups.add(group);
  }
  if (matchType !== ALL_MATCH_TYPES) params.append("matchType", matchType);
  return groups.size === 2 ? params : null;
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
