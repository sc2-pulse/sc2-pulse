import { describe, expect, it } from "vitest";
import {
  LEAGUE,
  RACE,
  REGION,
  SOCIAL_MEDIA,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "./enums";
import {
  enumOfFullName,
  enumOfId,
  enumOfName,
  enumOfNamePrefix,
  enumOfProperty,
  findEnumOfName,
  getMemberCount,
} from "./enumUtil";

describe("enumUtil", () => {
  it.each([
    [1, REGION.US],
    [2, REGION.EU],
    [3, REGION.KR],
    [5, REGION.CN],
  ])("enumOfId(%i)", (code, expected) => {
    expect(enumOfId(code, REGION)).toBe(expected);
  });

  it.each([0, 4, 6])("enumOfId(%i) throws", (code) => {
    expect(() => enumOfId(code, REGION)).toThrow("Invalid id");
  });

  it.each([
    ["eu", REGION.EU],
    ["EU", REGION.EU],
    ["Eu", REGION.EU],
    ["kr", REGION.KR],
  ])("enumOfName(%j)", (name, expected) => {
    expect(enumOfName(name, REGION)).toBe(expected);
  });

  it.each(["xx", ""])("enumOfName(%j) throws", (name) => {
    expect(() => enumOfName(name, REGION)).toThrow("Invalid name");
  });

  it.each([
    ["zerg", RACE.ZERG],
    ["ZERG", RACE.ZERG],
    ["xx", undefined],
  ])("findEnumOfName(%j)", (name, expected) => {
    expect(findEnumOfName(name, RACE)).toBe(expected);
  });

  it.each([
    ["LOTV_1V1", TEAM_FORMAT._1V1],
    ["lotv_archon", TEAM_FORMAT.ARCHON],
  ])("enumOfFullName(%j)", (fullName, expected) => {
    expect(enumOfFullName(fullName, TEAM_FORMAT)).toBe(expected);
  });

  it.each(["_1V1", ""])("enumOfFullName(%j) throws", (fullName) => {
    expect(() => enumOfFullName(fullName, TEAM_FORMAT)).toThrow(
      "Invalid full name",
    );
  });

  it.each([
    ["p", RACE.PROTOSS],
    ["Z", RACE.ZERG],
    ["ter", RACE.TERRAN],
    // matches every name: the first one
    ["", RACE.TERRAN],
  ])("enumOfNamePrefix(%j)", (prefix, expected) => {
    expect(enumOfNamePrefix(prefix, RACE)).toBe(expected);
  });

  it("enumOfNamePrefix throws for an unknown prefix", () => {
    expect(() => enumOfNamePrefix("x", RACE)).toThrow("Invalid name");
  });

  it("finds enums by a property", () => {
    expect(enumOfProperty("shortName", "gra", LEAGUE)).toBe(LEAGUE.GRANDMASTER);
    expect(enumOfProperty("shortName", "mas", LEAGUE)).toBe(LEAGUE.MASTER);
    expect(enumOfProperty("baseUserUrl", null, SOCIAL_MEDIA)).toBe(
      SOCIAL_MEDIA.DISCORD,
    );
    expect(() =>
      enumOfProperty<{ readonly shortName: string }, "shortName">(
        "shortName",
        "xyz",
        LEAGUE,
      ),
    ).toThrow("Invalid shortName");
  });

  it.each([
    [TEAM_FORMAT._1V1, 1],
    [TEAM_FORMAT._2V2, 2],
    [TEAM_FORMAT._3V3, 3],
    [TEAM_FORMAT._4V4, 4],
    [TEAM_FORMAT.ARCHON, 2],
  ])("getMemberCount of $name", (format, arrangedCount) => {
    expect(getMemberCount(format, TEAM_TYPE.ARRANGED)).toBe(arrangedCount);
    expect(getMemberCount(format, TEAM_TYPE.RANDOM)).toBe(1);
  });
});
