// The entity buffer (legacy `Buffer.js`, `BufferUtil.js`): teams and clans
// collected from any table to use together: versus, group and team MMR
// views, copied ids, tool links. Page memory only, like legacy.

import { createStore } from "zustand/vanilla";
import type { Clan } from "../queries/clans";
import type { LadderTeam } from "../queries/teams";
import type { ReadonlyStore } from "../services/store";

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

export interface EntityBuffer extends ReadonlyStore<EntityBufferState> {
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
  const store = createStore<EntityBufferState>(() => EMPTY_ENTITY_BUFFER);
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    toggleTeam(team) {
      if (team.id == null) return;
      store.setState({
        teams: toggled(store.getState().teams, team.id, team),
        changedAt: now(),
      });
    },
    toggleClan(clan) {
      if (clan.id == null) return;
      store.setState({
        clans: toggled(store.getState().clans, clan.id, clan),
        changedAt: now(),
      });
    },
    setTeamGroup(teamId, group) {
      const teams = regrouped(store.getState().teams, teamId, group);
      if (teams !== store.getState().teams) store.setState({ teams });
    },
    setClanGroup(clanId, group) {
      const clans = regrouped(store.getState().clans, clanId, group);
      if (clans !== store.getState().clans) store.setState({ clans });
    },
    clear() {
      const { teams, clans } = store.getState();
      if (teams.size === 0 && clans.size === 0) return;
      store.setState({ teams: new Map(), clans: new Map(), changedAt: now() });
    },
  };
}
