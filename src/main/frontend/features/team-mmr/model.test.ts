import { describe, expect, it } from "vitest";
import { InvalidUrlParamsError } from "../../core/domain/urlParams";
import type { LadderTeam } from "../../core/queries/teams";
import { parseTeamMmrParams, teamMmrDescription, teamMmrTitle } from "./model";

describe("parseTeamMmrParams", () => {
  it("parses the uids", () => {
    expect(
      parseTeamMmrParams(
        new URLSearchParams(
          "type=team-mmr&teamLegacyUid=201-0-2-1.1.1&teamLegacyUid=202-0-1-1.1.1~1.2.1",
        ),
      ),
    ).toEqual(["201-0-2-1.1.1", "202-0-1-1.1.1~1.2.1"]);
  });

  it("rejects malformed uids by name", () => {
    expect(() =>
      parseTeamMmrParams(
        new URLSearchParams("teamLegacyUid=201-0-2-1.1.1&teamLegacyUid=x"),
      ),
    ).toThrow(new InvalidUrlParamsError([["teamLegacyUid", "x"]]));
  });

  it.each([0, 501])("rejects %i uids like legacy", (count) => {
    const search = new URLSearchParams(
      Array.from({ length: count }, () => ["teamLegacyUid", "201-0-2-1.1.1"]),
    );
    expect(() => parseTeamMmrParams(search)).toThrow(
      `Invalid teamLegacyUid count: ${String(count)}, expected: 1-500`,
    );
  });
});

function team(name: string): LadderTeam {
  return {
    id: 1,
    rating: 100,
    wins: 1,
    losses: 1,
    ties: 0,
    divisionId: 1,
    queueType: 201,
    league: { type: 0, queueType: 201, teamType: 0 },
    legacyId: "1.1.1",
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    members: [
      {
        character: {
          id: 1,
          accountId: 1,
          battlenetId: 1,
          name: `${name}#1`,
          realm: 1,
          region: "EU",
        },
        account: { id: 1, battleTag: `${name}#1`, partition: "GLOBAL" },
        zergGamesPlayed: 1,
      },
    ],
  };
}

describe("teamMmrTitle", () => {
  it("names up to 3 teams", () => {
    expect(teamMmrTitle([])).toBe("Team MMR history");
    expect(teamMmrTitle([team("a"), team("b")])).toBe(
      "1V1, a(z) | 1V1, b(z) team MMR history",
    );
    expect(
      teamMmrTitle([team("a"), team("b"), team("c"), team("d"), team("e")]),
    ).toBe("1V1, a(z) | 1V1, b(z) | 1V1, c(z) | +2 team MMR history");
  });
});

describe("teamMmrDescription", () => {
  it("counts teams and entries", () => {
    expect(teamMmrDescription(0, 0)).toBe("Complete team MMR history");
    expect(teamMmrDescription(2, 10)).toBe(
      "Complete team MMR history, 2 teams, 10 entries.",
    );
  });
});
