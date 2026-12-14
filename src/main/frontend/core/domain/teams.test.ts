import { describe, expect, it } from "vitest";
import { LEAGUE, RACE } from "./enums";
import {
  favoriteRace,
  globalLeagueRange,
  regionLeagueRange,
  teamHistoryHref,
  teamName,
  teamsRegion,
} from "./teams";

describe("teamHistoryHref", () => {
  it("links the team MMR history page of the team", () => {
    expect(
      teamHistoryHref("/sc2", {
        queueType: 201,
        teamType: 0,
        region: "EU",
        legacyId: "2.10.1",
      }),
    ).toBe("/sc2/team/history?type=team-mmr&teamLegacyUid=201-0-2-2.10.1");
  });
});

describe("globalLeagueRange", () => {
  it("is Grandmaster for the top teams of all regions", () => {
    expect(
      globalLeagueRange({ globalRank: 800, globalTeamCount: 1000 }),
    ).toEqual({ league: LEAGUE.GRANDMASTER, tierType: 0 });
  });

  it("is the tier of the global top percentage below them", () => {
    expect(
      globalLeagueRange({ globalRank: 801, globalTeamCount: 100_000 }),
    ).toMatchObject({ league: LEAGUE.MASTER, tierType: 0 });
  });

  it.each([null, 0])("is undefined without a rank (%j)", (globalRank) => {
    expect(
      globalLeagueRange({ globalRank, globalTeamCount: 10 }),
    ).toBeUndefined();
  });
});

describe("regionLeagueRange", () => {
  it("is Grandmaster for the top 200 teams of the region", () => {
    expect(
      regionLeagueRange({ regionRank: 200, regionTeamCount: 1000 }),
    ).toEqual({ league: LEAGUE.GRANDMASTER, tierType: 0 });
    expect(
      regionLeagueRange({ regionRank: 201, regionTeamCount: 1000 }),
    ).toMatchObject({ league: LEAGUE.DIAMOND });
  });

  it("is undefined without a rank", () => {
    expect(
      regionLeagueRange({ regionRank: null, regionTeamCount: 10 }),
    ).toBeUndefined();
  });
});

describe("favoriteRace", () => {
  it.each([
    [{}, RACE.TERRAN],
    [{ terranGamesPlayed: 2, zergGamesPlayed: 2 }, RACE.TERRAN],
    [
      { terranGamesPlayed: 1, randomGamesPlayed: 3, zergGamesPlayed: 2 },
      RACE.RANDOM,
    ],
  ])("%j: %o", (member, race) => {
    expect(favoriteRace(member)).toBe(race);
  });
});

describe("teamName", () => {
  const members = [
    {
      character: { name: "IlIlIl#1" },
      account: { battleTag: "Serral#123" },
      zergGamesPlayed: 5,
    },
    { character: { name: "Dark#2" }, account: { battleTag: "Dark#2" } },
  ];

  it("lists the format, the members' names and races, and the id", () => {
    expect(teamName({ id: 7, queueType: 202, members })).toBe(
      "2V2, Serral(IlIlIl, z), Dark(t), 7",
    );
    expect(teamName({ id: 7, queueType: 202, members }, false)).toBe(
      "2V2, Serral(IlIlIl, z), Dark(t)",
    );
  });
});

describe("teamsRegion", () => {
  it("is the only region, else EU", () => {
    expect(teamsRegion([{ region: "US" }, { region: "US" }])).toBe("US");
    expect(teamsRegion([{ region: "US" }, { region: "KR" }])).toBe("EU");
    expect(teamsRegion([])).toBe("EU");
  });
});
