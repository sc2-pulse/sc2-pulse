import { describe, expect, it } from "vitest";
import {
  parseUrlSearch,
  stringifyUrlSearch,
  urlSearchParamsOf,
} from "./urlSearch";

describe("parseUrlSearch", () => {
  it("keeps values as strings and repeated keys as arrays", () => {
    expect(
      parseUrlSearch("?season=62&region=US&region=EU&name=123&flag=true"),
    ).toEqual({
      season: "62",
      region: ["US", "EU"],
      name: "123",
      flag: "true",
    });
  });

  it("decodes form encoding and keeps empty values", () => {
    expect(parseUrlSearch("name=a+b%23c&rating=")).toEqual({
      name: "a b#c",
      rating: "",
    });
  });

  it("parses an empty query", () => {
    expect(parseUrlSearch("")).toEqual({});
    expect(parseUrlSearch("?")).toEqual({});
  });

  it("orders keys by their first occurrence", () => {
    expect(
      Object.keys(parseUrlSearch("season=1&region=US&queue=x&region=EU")),
    ).toEqual(["season", "region", "queue"]);
  });
});

describe("stringifyUrlSearch", () => {
  it("writes repeated keys in key order, without JSON", () => {
    expect(
      stringifyUrlSearch({
        season: "62",
        region: ["US", "EU"],
        name: "a b#c",
        missing: undefined,
      }),
    ).toBe("?season=62&region=US&region=EU&name=a+b%23c");
  });

  it("writes nothing for an empty search", () => {
    expect(stringifyUrlSearch({})).toBe("");
    expect(stringifyUrlSearch({ region: [] })).toBe("");
  });

  it("round-trips a parsed query", () => {
    const query = "?season=62&queue=LOTV_1V1&region=US&region=EU&sort=-rating";
    expect(stringifyUrlSearch(parseUrlSearch(query))).toBe(query);
  });

  it.each([[1], [true], [null], [{ a: "b" }], [["a", 1]]])(
    "rejects a non-string value %j",
    (value) => {
      expect(() => urlSearchParamsOf({ value })).toThrow(TypeError);
    },
  );
});
