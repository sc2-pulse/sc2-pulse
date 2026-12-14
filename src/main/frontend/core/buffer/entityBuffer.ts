// The entity buffer (legacy `Buffer.js`, `BufferUtil.js`): teams and clans
// collected from any table to use together: versus, group and team MMR
// views, copied ids, tool links. Page memory only, like legacy.

import type { Clan } from "../queries/clans";
import type { LadderTeam } from "../queries/teams";

/** The versus side of an item (legacy `bufferGroup`, "G1"/"G2"). */
export type BufferGroup = 1 | 2;

export interface BufferEntry<T> {
  readonly item: T;
  readonly group: BufferGroup;
}

export interface EntityBufferState {
  /** By id, in the order they were added. */
  readonly teams: ReadonlyMap<number, BufferEntry<LadderTeam>>;
  readonly clans: ReadonlyMap<number, BufferEntry<Clan>>;
  /**
   * Epoch millis of the last added or removed item. Legacy re-rendered the
   * buffer tables then, so "last played" is relative to it.
   */
  readonly changedAt: number;
}

export const EMPTY_ENTITY_BUFFER: EntityBufferState = Object.freeze({
  teams: new Map(),
  clans: new Map(),
  changedAt: 0,
});

export interface EntityBuffer {
  readonly getState: () => EntityBufferState;
  readonly subscribe: (listener: () => void) => () => void;
  /** Adds the team (group 1) or removes it. Teams without an id are ignored. */
  readonly toggleTeam: (team: LadderTeam) => void;
  /** Adds the clan (group 1) or removes it. Clans without an id are ignored. */
  readonly toggleClan: (clan: Clan) => void;
  readonly setTeamGroup: (teamId: number, group: BufferGroup) => void;
  readonly setClanGroup: (clanId: number, group: BufferGroup) => void;
  readonly clear: () => void;
}

function toggled<T>(
  entries: ReadonlyMap<number, BufferEntry<T>>,
  id: number,
  item: T,
): Map<number, BufferEntry<T>> {
  const next = new Map(entries);
  if (!next.delete(id)) next.set(id, { item, group: 1 });
  return next;
}

function regrouped<T>(
  entries: ReadonlyMap<number, BufferEntry<T>>,
  id: number,
  group: BufferGroup,
): ReadonlyMap<number, BufferEntry<T>> {
  const entry = entries.get(id);
  if (entry === undefined || entry.group === group) return entries;
  // Same key: the item keeps its position.
  return new Map(entries).set(id, { item: entry.item, group });
}

export function createEntityBuffer(now: () => number): EntityBuffer {
  let state = EMPTY_ENTITY_BUFFER;
  const listeners = new Set<() => void>();
  const update = (next: EntityBufferState) => {
    if (next === state) return;
    state = next;
    for (const listener of listeners) listener();
  };
  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    toggleTeam(team) {
      if (team.id == null) return;
      update({
        ...state,
        teams: toggled(state.teams, team.id, team),
        changedAt: now(),
      });
    },
    toggleClan(clan) {
      if (clan.id == null) return;
      update({
        ...state,
        clans: toggled(state.clans, clan.id, clan),
        changedAt: now(),
      });
    },
    setTeamGroup(teamId, group) {
      const teams = regrouped(state.teams, teamId, group);
      if (teams !== state.teams) update({ ...state, teams });
    },
    setClanGroup(clanId, group) {
      const clans = regrouped(state.clans, clanId, group);
      if (clans !== state.clans) update({ ...state, clans });
    },
    clear() {
      if (state.teams.size === 0 && state.clans.size === 0) return;
      update({ teams: new Map(), clans: new Map(), changedAt: now() });
    },
  };
}
