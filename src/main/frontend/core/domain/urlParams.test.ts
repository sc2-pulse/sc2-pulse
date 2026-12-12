import { describe, expect, it } from "vitest";
import { z } from "zod";
import { REGION } from "./enums";
import { fullNameParam, integerParam, parseUrlParams } from "./urlParams";

const SCHEMA = z.object({
  season: integerParam,
  region: z.array(fullNameParam(REGION)),
  name: z.string().optional(),
});

function parse(search: string) {
  return parseUrlParams(SCHEMA, new URLSearchParams(search), {
    arrays: ["region"],
  });
}

describe("parseUrlParams", () => {
  it("parses known parameters, ignores unknown ones", () => {
    expect(parse("season=10&region=us&type=x")).toEqual({
      season: 10,
      region: ["US"],
    });
    expect(parse("season=10&region=US&region=EU&name=a")).toEqual({
      season: 10,
      region: ["US", "EU"],
      name: "a",
    });
  });

  it("parses a missing array parameter as empty", () => {
    expect(parse("season=10")).toEqual({ season: 10, region: [] });
  });

  it.each([
    ["region=US", "Invalid parameters: season (missing)"],
    ["season=&region=US", "Invalid parameters: season="],
    ["season=1e3", "Invalid parameters: season=1e3"],
    ["season=-1", "Invalid parameters: season=-1"],
    ["season=9007199254740993", "Invalid parameters: season=9007199254740993"],
    // Only the rejected values of an array.
    [
      "season=1&region=US&region=XX&region=EU&region=YY",
      "Invalid parameters: region=XX, region=YY",
    ],
    // Every value of a repeated single parameter.
    ["season=1&name=a&name=b", "Invalid parameters: name=a, name=b"],
    ["season=x&region=XX", "Invalid parameters: season=x, region=XX"],
  ])("names the invalid parameters of %s", (search, message) => {
    expect(() => parse(search)).toThrow(expect.objectContaining({ message }));
  });
});
