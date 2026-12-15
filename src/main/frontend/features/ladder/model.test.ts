import { describe, expect, it } from "vitest";
import { ladderFormErrors, parseLadderParams } from "./model";

const FILTER = "season=1&queue=LOTV_1V1&teamType=ARRANGED&region=EU";

function parse(search: string) {
  return parseLadderParams(new URLSearchParams(search));
}

describe("parseLadderParams", () => {
  it("reads the page's cursor and sort", () => {
    expect(parse(`${FILTER}&type=ladder&before=b&sort=rating`)).toEqual({
      filter: {
        season: 1,
        queue: "LOTV_1V1",
        teamType: "ARRANGED",
        regions: ["EU"],
        // missing: all
        leagues: [
          "BRONZE",
          "SILVER",
          "GOLD",
          "PLATINUM",
          "DIAMOND",
          "MASTER",
          "GRANDMASTER",
        ],
      },
      cursor: { before: "b" },
      sort: "rating",
    });
  });

  it("is the first page by MMR, descending, without a cursor and sort", () => {
    expect(parse(FILTER)).toMatchObject({ cursor: {}, sort: "-rating" });
  });

  it.each([
    [`${FILTER}&sort=wins`, "Invalid parameters: sort=wins"],
    [`${FILTER}&after=`, "Invalid parameters: after="],
    [`${FILTER}&before=b&after=a`, "Invalid parameters: before=b, after=a"],
    [
      "queue=LOTV_1V1&teamType=ARRANGED",
      "Invalid parameters: season (missing)",
    ],
  ])("rejects %s", (search, message) => {
    expect(() => parse(search)).toThrow(expect.objectContaining({ message }));
  });
});

describe("ladderFormErrors", () => {
  it.each([
    ["region=EU&league=GOLD", ""],
    ["league=GOLD", "You must select at least one region"],
    [
      "season=1",
      "You must select at least one region. You must select at least one league",
    ],
  ])("of %s: %j", (fields, errors) => {
    expect(ladderFormErrors(new URLSearchParams(fields))).toBe(errors);
  });
});
