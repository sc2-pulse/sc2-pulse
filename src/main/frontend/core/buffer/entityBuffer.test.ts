import { describe, expect, it, vi } from "vitest";
import type { Clan } from "../queries/clans";
import type { LadderTeam } from "../queries/teams";
import { createEntityBuffer } from "./entityBuffer";

function team(id: number | null): LadderTeam {
  return {
    id,
    rating: 1000,
    wins: 1,
    losses: 1,
    ties: 0,
    divisionId: 1,
    league: { type: 0, queueType: 201, teamType: 0 },
    tierType: 0,
    legacyId: `1.${String(id)}.1`,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
  };
}

function clan(id: number): Clan {
  return { id, tag: `C${String(id)}`, region: "EU" };
}

describe("createEntityBuffer", () => {
  it("adds and removes items in insertion order, group 1 by default", () => {
    let time = 10;
    const buffer = createEntityBuffer(() => time);
    buffer.toggleTeam(team(2));
    buffer.toggleTeam(team(1));
    buffer.toggleClan(clan(5));
    time = 20;
    buffer.toggleTeam(team(2));

    const state = buffer.getState();
    expect([...state.teams.keys()]).toEqual([1]);
    expect(state.teams.get(1)).toEqual({ item: team(1), group: 1 });
    expect([...state.clans.keys()]).toEqual([5]);
    expect(state.changedAt).toBe(20);
  });

  it("moves items between groups in place without a change time", () => {
    let time = 10;
    const buffer = createEntityBuffer(() => time);
    buffer.toggleTeam(team(1));
    buffer.toggleTeam(team(2));
    buffer.toggleClan(clan(5));
    time = 20;
    buffer.setTeamGroup(1, 2);
    buffer.setClanGroup(5, 2);

    const state = buffer.getState();
    expect([...state.teams].map(([id, entry]) => [id, entry.group])).toEqual([
      [1, 2],
      [2, 1],
    ]);
    expect(state.clans.get(5)?.group).toBe(2);
    expect(state.changedAt).toBe(10);
  });

  it("notifies listeners of changes only", () => {
    const buffer = createEntityBuffer(() => 0);
    const listener = vi.fn();
    const unsubscribe = buffer.subscribe(listener);

    buffer.clear();
    buffer.setTeamGroup(1, 2);
    buffer.toggleTeam(team(null));
    expect(listener).not.toHaveBeenCalled();
    const empty = buffer.getState();

    buffer.toggleTeam(team(1));
    buffer.setTeamGroup(1, 1);
    expect(listener).toHaveBeenCalledTimes(1);
    buffer.setTeamGroup(1, 2);
    buffer.clear();
    expect(listener).toHaveBeenCalledTimes(3);
    expect(buffer.getState()).not.toBe(empty);
    expect(buffer.getState().teams.size).toBe(0);

    unsubscribe();
    buffer.toggleClan(clan(1));
    expect(listener).toHaveBeenCalledTimes(3);
  });
});
