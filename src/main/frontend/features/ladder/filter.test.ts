import { describe, expect, it } from "vitest";
import { ladderFilterUrlParams, parseLadderFilter } from "./filter";

function parse(search: string) {
  return parseLadderFilter(new URLSearchParams(search));
}

const ALL_REGIONS = ["US", "EU", "KR", "CN"] as const;
const ALL_LEAGUES = [
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "DIAMOND",
  "MASTER",
  "GRANDMASTER",
] as const;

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

  it("selects all regions and leagues, in enum order, when they are missing", () => {
    expect(parse("season=50&queue=LOTV_1V1&teamType=ARRANGED")).toMatchObject({
      regions: ALL_REGIONS,
      leagues: ALL_LEAGUES,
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

describe("ladderFilterUrlParams", () => {
  const filter = {
    season: 1,
    queue: "LOTV_1V1",
    teamType: "ARRANGED",
  } as const;

  it("leaves out regions and leagues when all are selected, in any order", () => {
    expect(
      ladderFilterUrlParams({
        ...filter,
        regions: [...ALL_REGIONS].reverse(),
        leagues: ALL_LEAGUES,
      }).toString(),
    ).toBe("season=1&queue=LOTV_1V1&teamType=ARRANGED");
  });

  it("keeps a partial selection in enum order without duplicates", () => {
    expect(
      ladderFilterUrlParams({
        ...filter,
        regions: ["EU", "US", "EU"],
        leagues: ALL_LEAGUES,
      }).toString(),
    ).toBe("season=1&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU");
  });
});
