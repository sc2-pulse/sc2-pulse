import { describe, expect, it } from "vitest";
import {
  CLAN_MEMBER_EVENT_TYPE,
  LOADING_STATUS,
} from "../../core/domain/enums";
import { groupIds } from "../../core/domain/group";
import type {
  LadderDistinctCharacter,
  LadderTeamMember,
} from "../../core/queries/characters";
import type { MatchParticipantRef } from "../matches";
import {
  activeLimitResult,
  activeLinkCharacters,
  clanHistoryRows,
  GROUP_LINK_OPERATIONS,
  groupHeaderText,
  isMainGroupParticipant,
  linkResult,
  sortLinkCharacters,
} from "./model";

const [REPLAY_STATS] = GROUP_LINK_OPERATIONS;
if (REPLAY_STATS === undefined) throw new Error("no link operation");

function member(id: number, clanId?: number): LadderTeamMember {
  return {
    character: {
      id,
      accountId: id,
      battlenetId: id,
      realm: 1,
      region: "EU",
      name: `Name${String(id)}#1`,
    },
    account: { id, partition: "GLOBAL", battleTag: `Tag${String(id)}#1` },
    ...(clanId === undefined
      ? {}
      : { clan: { id: clanId, tag: "AURA", region: "EU" } }),
  };
}

function character(
  id: number,
  games: { current?: number; previous?: number; total?: number } = {},
  rated = true,
): LadderDistinctCharacter {
  return {
    currentStats: {
      gamesPlayed: games.current ?? null,
      rating: rated ? 4000 : null,
    },
    previousStats: { gamesPlayed: games.previous ?? null },
    totalGamesPlayed: games.total ?? 0,
    members: member(id),
  };
}

describe("groupHeaderText", () => {
  it("names the first clan, then pro player, account or character, with the count of the others", () => {
    expect(
      groupHeaderText({
        clans: [
          { id: 1, tag: "AURA", region: "EU", name: "Aurora" },
          { id: 2, tag: "NRTH", region: "EU" },
        ],
        characters: [character(1)],
      }),
    ).toBe("[AURA] Aurora(+2)");
    expect(
      groupHeaderText({
        proPlayers: [
          {
            proPlayer: { id: 1, nickname: "Serral" },
            proTeam: { shortName: "ENCE" },
          },
        ],
      }),
    ).toBe("[ENCE]Serral");
    expect(
      groupHeaderText({
        accounts: [{ id: 5, partition: "GLOBAL", battleTag: "f#123" }],
      }),
    ).toBe("5");
    expect(groupHeaderText({ characters: [character(7)] })).toBe("Name7");
    expect(groupHeaderText({})).toBe("");
  });
});

describe("isMainGroupParticipant", () => {
  it("marks members of the group's clans and characters", () => {
    const isMain = isMainGroupParticipant(
      groupIds({ clanId: [10], characterId: [2] }),
    );
    const team: Extract<MatchParticipantRef, { kind: "member" }>["team"] = {
      team: {
        divisionId: 1,
        league: { type: 4, queueType: 201, teamType: 0 },
        legacyId: "1.1.1",
        losses: 0,
        primaryDataUpdated: "2020-01-01T00:00:00Z",
        rating: 3000,
        region: "EU",
        season: 1,
        ties: 0,
        wins: 1,
      },
      participant: {
        participant: { decision: "WIN", matchId: 1, playerCharacterId: 1 },
      },
    };
    expect(isMain({ kind: "member", team, member: member(1, 10) })).toBe(true);
    expect(isMain({ kind: "member", team, member: member(2) })).toBe(true);
    expect(isMain({ kind: "member", team, member: member(3, 11) })).toBe(false);
    expect(isMain({ kind: "unknown", characterId: 2 })).toBe(false);
  });
});

describe("links", () => {
  it("sorts by current, previous and total games", () => {
    const sorted = sortLinkCharacters([
      character(1, { current: 1, previous: 9 }),
      character(2, { current: 5 }),
      character(3, { current: 1, previous: 9, total: 100 }),
      character(4, { previous: 3 }),
    ]);
    expect(sorted.map((c) => c.members.character.id)).toEqual([2, 3, 1, 4]);
  });

  it("takes characters up to the limit when the rest are inactive", () => {
    const active = Array.from({ length: 20 }, (_, i) => character(i));
    const inactive = character(20, {}, false);
    expect(activeLinkCharacters([...active, inactive], 20)).toEqual(active);
    expect(activeLinkCharacters([...active, character(20)], 20)).toBeNull();
    expect(activeLinkCharacters(active, 20)).toBe(active);
  });

  it("names the active characters over the limit", () => {
    const sorted = [
      ...Array.from({ length: 22 }, (_, i) => character(i)),
      character(22, {}, false),
    ];
    expect(activeLimitResult(REPLAY_STATS, sorted)).toEqual({
      type: REPLAY_STATS.type,
      status: LOADING_STATUS.ERROR,
      errors: ["Active profile limit exceeded(22/20)"],
      url: null,
      missing: [],
      excluded: [],
    });
  });

  it("combines the profile ids into one link, with missing and excluded characters", () => {
    const sorted = [character(1), character(2), character(3, {}, false)];
    const active = sorted.slice(0, 2);
    const result = linkResult(
      REPLAY_STATS,
      [
        {
          playerCharacterId: 2,
          links: [
            { playerCharacterId: 2, type: "REPLAY_STATS", relativeUrl: "9" },
          ],
          failedTypes: [],
        },
        {
          playerCharacterId: 1,
          links: [
            { playerCharacterId: 1, type: "REPLAY_STATS", relativeUrl: "10" },
          ],
          failedTypes: [],
        },
      ],
      sorted,
      active,
    );
    expect(result.url).toBe("https://sc2replaystats.com/player/10,9");
    expect(result.status).toBe(LOADING_STATUS.COMPLETE);
    expect(result.missing).toEqual([]);
    expect(result.excluded).toEqual([sorted[2]]);

    const missing = linkResult(
      REPLAY_STATS,
      [{ playerCharacterId: 1, links: [], failedTypes: [] }],
      sorted,
      active,
    );
    expect(missing.url).toBeNull();
    expect(missing.missing).toEqual(active);
  });

  it("has no link when a request failed", () => {
    const result = linkResult(
      REPLAY_STATS,
      [
        {
          playerCharacterId: 1,
          links: [
            { playerCharacterId: 1, type: "REPLAY_STATS", relativeUrl: "10" },
          ],
          failedTypes: ["REPLAY_STATS"],
        },
      ],
      [character(1)],
      [character(1)],
    );
    expect(result.status).toBe(LOADING_STATUS.ERROR);
    expect(result.url).toBeNull();
  });
});

describe("clanHistoryRows", () => {
  const clan = { id: 10, tag: "AURA", region: "EU" } as const;

  it("joins the events with their characters and clans", () => {
    const event = {
      playerCharacterId: 1,
      clanId: 10,
      type: "LEAVE" as const,
      created: "2020-01-01T00:00:00Z",
    };
    expect(
      clanHistoryRows({
        events: [event],
        characters: [character(1)],
        clans: [clan],
      }),
    ).toEqual([
      {
        event,
        type: CLAN_MEMBER_EVENT_TYPE.LEAVE,
        character: character(1),
        clan,
      },
    ]);
  });

  it("fails without the event's character", () => {
    expect(() =>
      clanHistoryRows({
        events: [
          {
            playerCharacterId: 2,
            clanId: 10,
            type: "JOIN",
            created: "2020-01-01T00:00:00Z",
          },
        ],
        characters: [character(1)],
        clans: [clan],
      }),
    ).toThrow("No character 2 in the clan history");
  });
});
