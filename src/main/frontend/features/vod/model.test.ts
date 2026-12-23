import { describe, expect, it } from "vitest";
import { InvalidUrlParamsError } from "../../core/domain/urlParams";
import {
  canonicalVodSearch,
  parseVodSearchParams,
  submittedVodSearch,
  vodSearchFields,
  vodMatchesRequest,
  vodSearchRangeErrors,
  vodSearchUrlParams,
} from "./model";

describe("parseVodSearchParams", () => {
  it("reads empty values as no filter (legacy links carry every field)", () => {
    const params = parseVodSearchParams(
      new URLSearchParams(
        "race=&raceVersus=&ratingMin=&ratingMax=&durationMin=&durationMax=" +
          "&mapId=&type=vod-search",
      ),
    );

    expect(vodMatchesRequest(params, null)).toEqual({});
    expect(vodSearchUrlParams(params).toString()).toBe("");
  });

  it("requests durations in seconds and keeps minutes in the URL", () => {
    const params = parseVodSearchParams(
      new URLSearchParams(
        "race=PROTOSS&raceVersus=ZERG&ratingMin=3000&ratingMax=4000" +
          "&durationMin=5&durationMax=20&mapId=7&includeSubOnly=true",
      ),
    );

    expect(vodMatchesRequest(params, "cursor")).toEqual({
      race: "PROTOSS",
      raceVersus: "ZERG",
      ratingMin: 3000,
      ratingMax: 4000,
      durationMin: 300,
      durationMax: 1200,
      mapId: 7,
      includeSubOnly: true,
      after: "cursor",
    });
    expect(vodSearchUrlParams(params).toString()).toBe(
      "race=PROTOSS&raceVersus=ZERG&ratingMin=3000&ratingMax=4000" +
        "&durationMin=5&durationMax=20&mapId=7&includeSubOnly=true",
    );
  });

  it.each([
    ["race=XX", "race=XX"],
    ["ratingMin=-1", "ratingMin=-1"],
    ["ratingMax=1.5", "ratingMax=1.5"],
    ["durationMax=5401", "durationMax=5401"],
    ["mapId=a", "mapId=a"],
    ["includeSubOnly=false", "includeSubOnly=false"],
    ["ratingMin=4000&ratingMax=3000", "ratingMax=3000"],
    ["durationMin=10&durationMax=5", "durationMax=5"],
  ])("rejects %s", (search, rejected) => {
    expect(() => parseVodSearchParams(new URLSearchParams(search))).toThrow(
      new InvalidUrlParamsError([
        rejected.split("=") as unknown as readonly [string, string],
      ]),
    );
  });
});

describe("vodSearchFields", () => {
  it.each([
    "",
    "race=PROTOSS&raceVersus=ZERG&ratingMin=0&ratingMax=4000" +
      "&durationMin=5&durationMax=20&mapId=7&includeSubOnly=true",
  ])("submits the shown search again: %s", (search) => {
    const params = parseVodSearchParams(new URLSearchParams(search));

    expect(submittedVodSearch(vodSearchFields(params))).toEqual(params);
    expect(canonicalVodSearch(new URLSearchParams(search)).toString()).toBe(
      search,
    );
  });
});

describe("vodSearchRangeErrors", () => {
  it("names every range whose max is below its min", () => {
    expect(
      vodSearchRangeErrors({
        ...vodSearchFields(null),
        ratingMin: "4000",
        ratingMax: "3000",
        durationMin: "10",
        durationMax: "5",
      }),
    ).toBe(
      "MMR Max must be greater than or equal to MMR Min. " +
        "Duration(minutes) Max must be greater than or equal to " +
        "Duration(minutes) Min",
    );
    expect(
      vodSearchRangeErrors({
        ...vodSearchFields(null),
        ratingMin: "3000",
        ratingMax: "3000",
        durationMax: "5",
      }),
    ).toBe("");
  });
});
