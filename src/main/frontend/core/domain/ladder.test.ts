import { describe, expect, it } from "vitest";
import { LEAGUE, RACE, TEAM_FORMAT, TEAM_TYPE } from "./enums";
import {
  calculateRank,
  getLeagueRange,
  getTeamFormatAndTeamTypeString,
  matchUpComparator,
  parseMatchUp,
} from "./ladder";

describe("ladder", () => {
  it.each<
    [number, number, keyof typeof LEAGUE | undefined, number | undefined]
  >([
    [1, 1000, "GRANDMASTER", 0],
    [200, 1000, "GRANDMASTER", 0],
    [201, 300000, "MASTER", 0],
    [3000, 300000, "MASTER", 0],
    [150000, 300000, "PLATINUM", 2],
    [299999, 300000, "BRONZE", 2],
    [300000, 300000, "BRONZE", 2],
    [300001, 300000, undefined, undefined],
  ])("getLeagueRange(%d, %d) is %s %s", (rank, teamCount, league, tierType) => {
    const range = getLeagueRange(rank, teamCount);
    expect(range?.league).toBe(league && LEAGUE[league]);
    expect(range?.tierType).toBe(tierType);
  });

  it.each([
    ["TvZ", RACE.TERRAN, RACE.ZERG],
    ["pvp", RACE.PROTOSS, RACE.PROTOSS],
    ["ZvR", RACE.ZERG, RACE.RANDOM],
  ])("parseMatchUp(%j)", (matchUp, race1, race2) => {
    expect(parseMatchUp(matchUp)).toEqual([race1, race2]);
  });

  it.each(["XvZ", "T"])("parseMatchUp(%j) throws", (matchUp) => {
    expect(() => parseMatchUp(matchUp)).toThrow();
  });

  it("orders match-ups by race", () => {
    const matchUps = ["ZvT", "TvZ", "PvP", "TvT", "ZvZ", "PvT", "RvR", "TvP"];
    expect(matchUps.toSorted(matchUpComparator)).toEqual([
      "TvT",
      "TvP",
      "TvZ",
      "PvT",
      "PvP",
      "ZvT",
      "ZvZ",
      "RvR",
    ]);
  });

  it.each<[keyof typeof TEAM_FORMAT, keyof typeof TEAM_TYPE, string]>([
    ["_1V1", "ARRANGED", "1V1"],
    ["_1V1", "RANDOM", "1V1"],
    ["_2V2", "ARRANGED", "2V2 Team"],
    ["_2V2", "RANDOM", "2V2 Solo"],
    ["_3V3", "ARRANGED", "3V3 Team"],
    ["_3V3", "RANDOM", "3V3 Solo"],
    ["_4V4", "ARRANGED", "4V4 Team"],
    ["_4V4", "RANDOM", "4V4 Solo"],
    ["ARCHON", "ARRANGED", "Archon Team"],
    ["ARCHON", "RANDOM", "Archon Solo"],
  ])("getTeamFormatAndTeamTypeString(%s, %s)", (format, type, expected) => {
    expect(
      getTeamFormatAndTeamTypeString(TEAM_FORMAT[format], TEAM_TYPE[type]),
    ).toBe(expected);
  });

  it.each([
    [1, 100, 0, 1],
    [3, 25, 7, 58],
  ])(
    "calculateRank(page %d, perPage %d, index %d)",
    (page, perPage, index, expected) => {
      expect(calculateRank({ page, perPage }, index)).toBe(expected);
    },
  );
});
