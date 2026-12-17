import { describe, expect, it } from "vitest";
import {
  matchTypesOfValue,
  parseVersusParams,
  versusApiQuery,
  versusHref,
  versusMatchTypeValue,
  type VersusParams,
} from "./versus";

const PARAMS: VersusParams = {
  clan1: [1, 2],
  team1: ["201-0-2-1.1.1"],
  clan2: [],
  team2: ["202-1-1-1.2.1"],
  matchType: ["_1V1", "_2V2"],
};

describe("parseVersusParams", () => {
  it("reads both groups and the match types; other parameters are ignored", () => {
    expect(
      parseVersusParams(
        new URLSearchParams(
          "type=versus&m=1&clan1=1&team1=201-0-2-1.1.1&clan1=2" +
            "&team2=202-1-1-1.2.1&matchType=_1V1&matchType=_2V2",
        ),
      ),
    ).toEqual(PARAMS);
  });

  it("names invalid values", () => {
    expect(() =>
      parseVersusParams(
        new URLSearchParams(
          "clan1=1&clan1=-1&team1=1.1.1&clan2=2&matchType=1v1",
        ),
      ),
    ).toThrow("Invalid parameters: clan1=-1, team1=1.1.1, matchType=1v1");
  });

  it("needs both groups", () => {
    expect(() =>
      parseVersusParams(new URLSearchParams("matchType=_1V1")),
    ).toThrow(
      "Invalid parameters: clan1 or team1 (missing), clan2 or team2 (missing)",
    );
  });
});

describe("versus links and requests", () => {
  it("links the view in parameter order", () => {
    expect(versusHref("/sc2", PARAMS)).toBe(
      "/sc2/?type=versus&m=1&clan1=1&clan1=2&team1=201-0-2-1.1.1" +
        "&team2=202-1-1-1.2.1&matchType=_1V1&matchType=_2V2",
    );
  });

  it("sends the match types as type and leaves empty parameters out", () => {
    expect(versusApiQuery(PARAMS)).toEqual({
      clan1: [1, 2],
      team1: ["201-0-2-1.1.1"],
      team2: ["202-1-1-1.2.1"],
      type: ["_1V1", "_2V2"],
    });
  });

  it("maps the match type select's value", () => {
    expect(versusMatchTypeValue(PARAMS)).toBe("_1V1");
    expect(versusMatchTypeValue({ ...PARAMS, matchType: [] })).toBe("all");
    expect(matchTypesOfValue("ARCHON")).toEqual(["ARCHON"]);
    expect(matchTypesOfValue("all")).toEqual([]);
  });
});
