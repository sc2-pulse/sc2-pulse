import { describe, expect, it } from "vitest";
import type { LadderTeam } from "../../core/queries/teams";
import {
  COMPARE_TEAMS,
  lastPlayedStatus,
  parseTeamSearchForm,
  parseTeamSearchParams,
  submittedTeamSearch,
  teamSearchFields,
  teamSearchUrlParams,
  teamWinRate,
  type TeamSearchParams,
} from "./model";

const NO_FILTERS: TeamSearchParams = {
  queue: "LOTV_1V1",
  league: "BRONZE",
  race: null,
  region: null,
  ratingMin: null,
  ratingMax: null,
  winsMin: null,
  winsMax: null,
};

function team(
  id: number,
  rating: number,
  lastPlayed: string | null,
): LadderTeam {
  return {
    id,
    rating,
    lastPlayed,
    wins: 0,
    losses: 0,
    ties: 0,
    divisionId: 1,
    league: { type: 0, queueType: 201, teamType: 0 },
    legacyId: "1.1.1",
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
  };
}

describe("parseTeamSearchParams", () => {
  it("parses the filters of a link and ignores legacy's extra fields", () => {
    expect(
      parseTeamSearchParams(
        new URLSearchParams(
          "queue=LOTV_2V2&league=DIAMOND&race=&region=EU&rating=&wins=" +
            "&wins=lastPlayedTimestamp&recent=true&ratingMin=1200" +
            "&ratingMax=1300&winsMin=28&winsMax=30",
        ),
      ),
    ).toEqual({
      queue: "LOTV_2V2",
      league: "DIAMOND",
      race: null,
      region: "EU",
      ratingMin: 1200,
      ratingMax: 1300,
      winsMin: 28,
      winsMax: 30,
    });
  });

  it.each([
    ["league=BRONZE", "Invalid parameters: queue (missing)"],
    ["queue=LOTV_1V1&league=bronze", "Invalid parameters: league=bronze"],
    [
      "queue=LOTV_1V1&league=BRONZE&race=ZERGS",
      "Invalid parameters: race=ZERGS",
    ],
    ["queue=LOTV_1V1&league=BRONZE&region=NA", "Invalid parameters: region=NA"],
    [
      "queue=LOTV_1V1&league=BRONZE&ratingMin=-1&winsMax=",
      "Invalid parameters: ratingMin=-1, winsMax=",
    ],
  ])("rejects %s", (search, message) => {
    expect(() => parseTeamSearchParams(new URLSearchParams(search))).toThrow(
      expect.objectContaining({ message }),
    );
  });
});

describe("parseTeamSearchForm", () => {
  function form(fields: string) {
    return parseTeamSearchForm(
      new URLSearchParams(`queue=LOTV_1V1&league=BRONZE&region=&${fields}`),
    );
  }

  it("searches MMR ± 50 and up to 2 fewer wins", () => {
    expect(form("race=ZERG&rating=1250&wins=30")).toEqual({
      ...NO_FILTERS,
      race: "ZERG",
      ratingMin: 1200,
      ratingMax: 1300,
      winsMin: 28,
      winsMax: 30,
    });
  });

  it("keeps the lower bounds at 1 MMR and 0 wins", () => {
    expect(form("rating=30&wins=1")).toMatchObject({
      ratingMin: 1,
      ratingMax: 80,
      winsMin: 0,
      winsMax: 1,
    });
  });

  it.each(["rating=&wins=", "rating=0&wins=0", ""])(
    "applies no MMR or wins filter for %j",
    (fields) => {
      expect(form(fields)).toEqual(NO_FILTERS);
    },
  );

  it.each([
    ["rating=1.5", "Invalid parameters: rating=1.5"],
    ["rating=20001", "Invalid parameters: rating=20001"],
    ["wins=-1", "Invalid parameters: wins=-1"],
    ["wins=abc", "Invalid parameters: wins=abc"],
  ])("rejects %s", (fields, message) => {
    expect(() => form(fields)).toThrow(expect.objectContaining({ message }));
  });
});

describe("teamSearchUrlParams", () => {
  it("writes the applied filters", () => {
    expect(
      teamSearchUrlParams({
        ...NO_FILTERS,
        region: "KR",
        ratingMin: 1200,
        ratingMax: 1300,
      }).toString(),
    ).toBe(
      "queue=LOTV_1V1&league=BRONZE&region=KR&ratingMin=1200&ratingMax=1300",
    );
  });

  it("writes links that parse to the same search", () => {
    const params: TeamSearchParams = {
      queue: "LOTV_ARCHON",
      league: "MASTER",
      race: "RANDOM",
      region: "CN",
      ratingMin: 1,
      ratingMax: 2,
      winsMin: 3,
      winsMax: 4,
    };

    expect(parseTeamSearchParams(teamSearchUrlParams(params))).toEqual(params);
  });
});

describe("teamSearchFields", () => {
  it.each([
    ["1250", "30"],
    ["30", "1"],
    ["", ""],
  ])("shows the submitted MMR %j and wins %j again", (rating, wins) => {
    const fields = {
      queue: "LOTV_1V1",
      league: "GOLD",
      race: "ZERG",
      region: "KR",
      rating,
      wins,
    };

    expect(teamSearchFields(submittedTeamSearch(fields))).toEqual(fields);
  });

  it("leaves out ranges the form can't have submitted", () => {
    expect(
      teamSearchFields({
        ...NO_FILTERS,
        ratingMin: 1000,
        ratingMax: 2000,
        winsMax: 5,
      }),
    ).toMatchObject({ rating: "", wins: "" });
  });
});

describe("COMPARE_TEAMS", () => {
  const teams = [
    team(1, 3000, "2020-01-01T00:00:00Z"),
    team(2, 2000, null),
    team(3, 1000, "2020-01-02T00:00:00Z"),
  ];

  it("sorts by the last game, teams without one last", () => {
    expect(
      teams.toSorted(COMPARE_TEAMS.lastPlayedTimestamp).map((t) => t.id),
    ).toEqual([3, 1, 2]);
  });

  it("sorts by MMR", () => {
    expect(teams.toSorted(COMPARE_TEAMS.rating).map((t) => t.id)).toEqual([
      1, 2, 3,
    ]);
  });
});

describe("team rows", () => {
  it("is online for 40 minutes and old after 14 days", () => {
    expect(lastPlayedStatus(40 * 60_000)).toBe("online");
    expect(lastPlayedStatus(40 * 60_000 + 1)).toBeNull();
    expect(lastPlayedStatus(14 * 86_400_000 - 1)).toBeNull();
    expect(lastPlayedStatus(14 * 86_400_000)).toBe("old");
  });

  it("has no win rate without decided games", () => {
    expect(teamWinRate({ ...team(1, 1, null), ties: 3 })).toBeNull();
    expect(teamWinRate({ ...team(1, 1, null), wins: 1, losses: 3 })).toBe(25);
  });
});
