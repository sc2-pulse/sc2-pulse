import { describe, expect, it } from "vitest";
import { loadLegacyScripts } from "./loadLegacyScripts";
import {
  LEAGUE,
  RACE,
  REGION,
  SOCIAL_MEDIA,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../core/domain/enums";
import {
  enumOfFullName,
  enumOfId,
  enumOfName,
  enumOfNamePrefix,
  enumOfProperty,
  findEnumOfName,
  getMemberCount,
} from "../../core/domain/enumUtil";

type EnumObject = Readonly<Record<string, object>>;
interface LegacyEnumUtil {
  enumOfId(id: number, enumObj: EnumObject): object;
  enumOfName(name: string, enumObj: EnumObject, throwError?: boolean): object;
  enumOfFullName(fullName: string, enumObj: EnumObject): object;
  enumOfNamePrefix(prefix: string, enumObj: EnumObject): object;
  enumOfProperty(property: string, val: unknown, enumObj: EnumObject): object;
  getMemberCount(teamFormat: object, teamType: object): number;
}

const legacy = loadLegacyScripts(
  ["enum.js", "EnumUtil.js"],
  ["EnumUtil", "REGION", "RACE", "LEAGUE", "TEAM_FORMAT", "TEAM_TYPE"],
) as {
  EnumUtil: LegacyEnumUtil;
  REGION: EnumObject;
  RACE: EnumObject;
  LEAGUE: EnumObject;
  TEAM_FORMAT: EnumObject;
  TEAM_TYPE: EnumObject;
};
const legacyEnumUtil = legacy.EnumUtil;

function legacyResult(lookup: () => object): object | string {
  try {
    return lookup();
  } catch (e) {
    return e instanceof Error ? e.message : "unknown error";
  }
}

function coreResult(lookup: () => object | undefined): object | string {
  try {
    return lookup() ?? "not found";
  } catch (e) {
    return e instanceof Error ? e.message : "unknown error";
  }
}

describe("enumUtil", () => {
  it.each([0, 1, 2, 3, 4, 5, 6])("enumOfId(%i)", (code) => {
    expect(coreResult(() => enumOfId(code, REGION))).toEqual(
      legacyResult(() => legacyEnumUtil.enumOfId(code, legacy.REGION)),
    );
  });

  it.each(["eu", "EU", "Eu", "kr", "xx", ""])("enumOfName(%j)", (name) => {
    expect(coreResult(() => enumOfName(name, REGION))).toEqual(
      legacyResult(() => legacyEnumUtil.enumOfName(name, legacy.REGION)),
    );
  });

  it.each(["zerg", "ZERG", "xx"])("findEnumOfName(%j)", (name) => {
    const legacyValue = legacyEnumUtil.enumOfName(name, legacy.RACE, false) as
      object | null;
    expect(findEnumOfName(name, RACE) ?? null).toEqual(legacyValue);
  });

  it.each(["LOTV_1V1", "lotv_archon", "_1V1", ""])(
    "enumOfFullName(%j)",
    (fullName) => {
      expect(coreResult(() => enumOfFullName(fullName, TEAM_FORMAT))).toEqual(
        legacyResult(() =>
          legacyEnumUtil.enumOfFullName(fullName, legacy.TEAM_FORMAT),
        ),
      );
    },
  );

  it.each(["p", "Z", "ter", "", "x"])("enumOfNamePrefix(%j)", (prefix) => {
    expect(coreResult(() => enumOfNamePrefix(prefix, RACE))).toEqual(
      legacyResult(() => legacyEnumUtil.enumOfNamePrefix(prefix, legacy.RACE)),
    );
  });

  it.each(["gra", "mas", "xyz"])("enumOfProperty(shortName, %j)", (value) => {
    expect(
      coreResult(() =>
        enumOfProperty(
          "shortName",
          value as (typeof LEAGUE)[keyof typeof LEAGUE]["shortName"],
          LEAGUE,
        ),
      ),
    ).toEqual(
      legacyResult(() =>
        legacyEnumUtil.enumOfProperty("shortName", value, legacy.LEAGUE),
      ),
    );
  });

  it("enumOfProperty with a nullable property", () => {
    expect(enumOfProperty("baseUserUrl", null, SOCIAL_MEDIA)).toBe(
      SOCIAL_MEDIA.DISCORD,
    );
  });

  it.each(Object.keys(TEAM_FORMAT) as (keyof typeof TEAM_FORMAT)[])(
    "getMemberCount(%s)",
    (format) => {
      for (const type of Object.keys(TEAM_TYPE) as (keyof typeof TEAM_TYPE)[])
        expect(getMemberCount(TEAM_FORMAT[format], TEAM_TYPE[type])).toBe(
          legacyEnumUtil.getMemberCount(
            legacy.TEAM_FORMAT[format] ?? {},
            legacy.TEAM_TYPE[type] ?? {},
          ),
        );
    },
  );
});
