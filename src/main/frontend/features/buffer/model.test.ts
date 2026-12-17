import { describe, expect, it } from "vitest";
import {
  createEntityBuffer,
  type EntityBuffer,
} from "../../core/buffer/entityBuffer";
import type { LadderTeamMember } from "../../core/queries/characters";
import type { Clan } from "../../core/queries/clans";
import type { LadderTeam } from "../../core/queries/teams";
import {
  bufferGroupIds,
  bufferVersusParams,
  characterIdsText,
  clanIdsText,
  teamLegacyUidsText,
  teamToolHref,
} from "./model";

function member(characterId: number, clan: Clan | null): LadderTeamMember {
  return {
    character: {
      id: characterId,
      accountId: characterId,
      battlenetId: characterId,
      name: `player${String(characterId)}#1`,
      realm: 1,
      region: "EU",
    },
    account: {
      id: characterId,
      partition: "GLOBAL",
      battleTag: `tag${String(characterId)}#1`,
    },
    clan,
  };
}

function clan(id: number): Clan {
  return { id, tag: `C${String(id)}`, region: "EU" };
}

function team(id: number, members: LadderTeamMember[] = []): LadderTeam {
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
    members,
  };
}

function buffer(teams: LadderTeam[], clans: Clan[] = []): EntityBuffer {
  const result = createEntityBuffer(() => 0);
  for (const item of teams) result.toggleTeam(item);
  for (const item of clans) result.toggleClan(item);
  return result;
}

describe("bufferVersusParams", () => {
  it("lists teams and clans by group, and a match type", () => {
    const items = buffer([team(1), team(2)], [clan(5)]);
    items.setTeamGroup(2, 2);

    expect(bufferVersusParams(items.getState(), "_1V1")).toEqual({
      clan1: [5],
      team1: ["201-0-2-1.1.1"],
      clan2: [],
      team2: ["201-0-2-1.2.1"],
      matchType: ["_1V1"],
    });
  });

  it("has no match type for all", () => {
    const items = buffer([team(1)], [clan(5)]);
    items.setClanGroup(5, 2);

    expect(bufferVersusParams(items.getState(), "all")).toEqual({
      clan1: [],
      team1: ["201-0-2-1.1.1"],
      clan2: [5],
      team2: [],
      matchType: [],
    });
  });

  it("needs items in both groups", () => {
    expect(
      bufferVersusParams(buffer([team(1)], [clan(5)]).getState(), "all"),
    ).toBeNull();
  });
});

describe("bufferGroupIds", () => {
  it("lists the clans", () => {
    expect(
      bufferGroupIds(buffer([team(1)], [clan(5), clan(6)]).getState())?.clanId,
    ).toEqual([5, 6]);
  });

  it("is null without clans", () => {
    expect(bufferGroupIds(buffer([team(1)]).getState())).toBeNull();
  });
});

describe("teamToolHref", () => {
  it("appends the teams' legacy uids", () => {
    expect(
      teamToolHref("https://x/?", buffer([team(1), team(2)]).getState()),
    ).toBe(
      "https://x/?teamLegacyUid=201-0-2-1.1.1&teamLegacyUid=201-0-2-1.2.1",
    );
  });

  it("is null without teams", () => {
    expect(
      teamToolHref("https://x/?", buffer([], [clan(5)]).getState()),
    ).toBeNull();
  });
});

describe("copied texts", () => {
  const state = buffer(
    [
      team(1, [member(10, clan(5)), member(11, null)]),
      team(2, [member(20, clan(5))]),
    ],
    [clan(5), clan(6)],
  ).getState();

  it("lists every member's character id", () => {
    expect(characterIdsText(state)).toBe("10,11,20");
  });

  it("lists the teams' legacy uids", () => {
    expect(teamLegacyUidsText(state)).toBe("201-0-2-1.1.1,201-0-2-1.2.1");
  });

  it("lists the members' clans, then the buffered clans", () => {
    expect(clanIdsText(state)).toBe("5,5,5,6");
  });
});
