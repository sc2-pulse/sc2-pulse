import { describe, expect, it } from "vitest";
import { parseLadderFilter } from "./filter";

function parse(search: string) {
  return parseLadderFilter(new URLSearchParams(search));
}

describe("parseLadderFilter", () => {
  it("parses the form parameters in any case, like legacy", () => {
    expect(
      parse(
        "season=50&queue=lotv_2v2&teamType=RANDOM&region=us&region=EU" +
          "&league=master&type=ladder&sort=-rating",
      ),
    ).toEqual({
      season: 50,
      queue: "LOTV_2V2",
      teamType: "RANDOM",
      regions: ["US", "EU"],
      leagues: ["MASTER"],
    });
  });

  it("selects no regions or leagues when they are missing, like the unchecked form", () => {
    expect(parse("season=50&queue=LOTV_1V1&teamType=ARRANGED")).toMatchObject({
      regions: [],
      leagues: [],
    });
  });

  it.each([
    [
      "queue=LOTV_1V1&teamType=ARRANGED",
      "Invalid parameters: season (missing)",
    ],
    [
      "season=x&queue=LOTV_5V5&teamType=ARRANGED",
      "Invalid parameters: season=x, queue=LOTV_5V5",
    ],
    [
      "season=1&queue=LOTV_1V1&teamType=SOLO&region=US&region=XX&league=TIN",
      "Invalid parameters: teamType=SOLO, region=XX, league=TIN",
    ],
  ])("rejects %s", (search, message) => {
    expect(() => parse(search)).toThrow(expect.objectContaining({ message }));
  });
});
