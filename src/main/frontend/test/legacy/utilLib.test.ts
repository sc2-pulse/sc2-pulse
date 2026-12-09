import { afterEach, describe, expect, it } from "vitest";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import { GRANDMASTER_TEAM_COUNT } from "../../core/domain/ladder";
import * as utilLib from "../../util-lib";
import { legacyTopLevelNames, loadLegacyScripts } from "./loadLegacyScripts";

// Input files of the legacy util bundle (the former util-build.mjs).
const UTIL_LIB_FILES = [
  "enum.js",
  "Util.js",
  "EnumUtil.js",
  "Cursor.js",
  "TeamLegacyIdEntry.js",
  "TeamLegacyId.js",
  "TeamLegacyUid.js",
  "SortParameter.js",
  "RequestRateLimiter.js",
  "SC2PulseAPI.js",
];
const LEGACY_NAMES = legacyTopLevelNames(UTIL_LIB_FILES);

// Page globals legacy Util reads; the old bundle had none of them.
const legacy = loadLegacyScripts(UTIL_LIB_FILES, LEGACY_NAMES, {
  ROOT_CONTEXT_PATH: "/",
  DEBUG: false,
  FAKE_NAME: SERVER_CONSTANTS.fakeName,
  SC2Restful: { GM_COUNT: GRANDMASTER_TEAM_COUNT },
  localStorage,
});
const lib: Record<string, unknown> = { ...utilLib };

function memberNames(value: unknown): string[] {
  const names = new Set<string>();
  const collect = (target: object | null, stop: object) => {
    for (
      let o = target;
      o !== null && o !== stop;
      o = Object.getPrototypeOf(o) as object | null
    )
      for (const name of Object.getOwnPropertyNames(o)) names.add(name);
  };
  if (typeof value === "function") {
    collect(value, Function.prototype);
    collect(value.prototype as object, Object.prototype);
  } else if (typeof value === "object" && value !== null) {
    collect(value, Object.prototype);
  }
  for (const builtIn of ["length", "name", "prototype", "constructor"])
    names.delete(builtIn);
  return [...names].sort();
}

function legacyFn(owner: string, name: string) {
  const fn: unknown = Reflect.get(legacy[owner] as object, name);
  if (typeof fn !== "function") throw new Error(`No legacy ${owner}.${name}`);
  return (...args: unknown[]): unknown =>
    Reflect.apply(fn, legacy[owner], args);
}

describe("util bundle contract", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    document.cookie = "XSRF-TOKEN=; max-age=0";
    localStorage.clear();
  });

  it("exports the legacy names", () => {
    expect(Object.keys(utilLib).sort()).toEqual([...LEGACY_NAMES].sort());
  });

  it.each(LEGACY_NAMES)("%s has the legacy members", (name) => {
    expect(memberNames(lib[name])).toEqual(memberNames(legacy[name]));
  });

  it.each(
    LEGACY_NAMES.filter(
      (name) =>
        /^[A-Z_]+$/.test(name) &&
        name !== "CLAN_CURSOR" &&
        name !== "CLAN_MEMBER_EVENT_TYPE",
    ),
  )("enum %s equals legacy", (name) => {
    expect(lib[name]).toEqual(legacy[name]);
  });

  it("creates clan member event icons like legacy ElementUtil", () => {
    const join = utilLib.CLAN_MEMBER_EVENT_TYPE["JOIN"];
    expect(join?.createElement().outerHTML).toBe(
      '<span class="text-success icofont-arrow-right" title="Joined"></span>',
    );
    const legacyJoin = (
      legacy["CLAN_MEMBER_EVENT_TYPE"] as Record<string, object>
    )["JOIN"];
    // toEqual treats undefined properties as missing.
    expect({ ...join, createElement: undefined }).toEqual({
      ...legacyJoin,
      createElement: undefined,
    });
  });

  it("escapes HTML; legacy always threw", () => {
    expect(() => legacyFn("Util", "escapeHtml")("<a>")).toThrow(ReferenceError);
    expect(utilLib.Util.escapeHtml(`<a href="/x?a=1&b='2'">\``)).toBe(
      "&lt;a href&#x3D;&quot;&#x2F;x?a&#x3D;1&amp;b&#x3D;&#39;2&#39;&quot;&gt;&#x60;",
    );
    expect(utilLib.Util.escapeHtml(12)).toBe("12");
  });

  it("looks enums up like legacy", () => {
    const { EnumUtil, REGION, TEAM_FORMAT } = utilLib;
    const legacyEnumUtil = (name: string) => legacyFn("EnumUtil", name);
    const legacyRegion = legacy["REGION"];
    expect(EnumUtil.enumOfId("2", REGION)).toEqual(
      legacyEnumUtil("enumOfId")("2", legacyRegion),
    );
    expect(EnumUtil.enumOfName("nope", REGION, false)).toBe(
      legacyEnumUtil("enumOfName")("nope", legacyRegion, false),
    );
    expect(EnumUtil.enumOfProperty("memberCount", "2", TEAM_FORMAT)).toEqual(
      legacyEnumUtil("enumOfProperty")(
        "memberCount",
        "2",
        legacy["TEAM_FORMAT"],
      ),
    );

    expect(EnumUtil.enumOfStoredFullName("region", REGION, null)).toBeNull();
    localStorage.setItem("region", "eu");
    expect(EnumUtil.enumOfStoredFullName("region", REGION, null)).toEqual(
      legacyEnumUtil("enumOfStoredFullName")("region", legacyRegion, null),
    );
  });

  it("adapts Util signatures like legacy", () => {
    const { Util } = utilLib;
    const meta = { page: 3, perPage: 50 };
    expect(Util.calculateRank({ meta }, 4)).toBe(
      legacyFn("Util", "calculateRank")({ meta }, 4),
    );
    expect(Util.getCookie("XSRF-TOKEN")).toBe(
      legacyFn("Util", "getCookie")("XSRF-TOKEN"),
    );
    document.cookie = "XSRF-TOKEN=token";
    expect(Util.addCsrfHeader({ method: "POST" })).toEqual(
      legacyFn("Util", "addCsrfHeader")({ method: "POST" }),
    );
    expect(Util.getCurrentPathInContext()).toBe(
      legacyFn("Util", "getCurrentPathInContext")(),
    );
    expect(Util.isMobile()).toBe(legacyFn("Util", "isMobile")());
    expect(Util.getPreferredLanguages()).toEqual(
      legacyFn("Util", "getPreferredLanguages")(),
    );
    const src = { a: 1 };
    expect(Util.cloneObject(src)).not.toBe(src);
    expect(Util.cloneObject(src)).toEqual(legacyFn("Util", "cloneObject")(src));
  });

  it("reads forms and formats dates like legacy", () => {
    document.body.innerHTML =
      '<form id="form-ladder"><input name="q" value="a b"><input name="r" value="1"></form>' +
      '<span class="datetime-iso">2025-03-15T10:20:30Z</span>';
    expect(utilLib.Util.getFormParameters()).toBe(
      legacyFn("Util", "getFormParameters")(),
    );

    utilLib.Util.formatDateTimes();
    const formatted = document.body.innerHTML;
    document.body.innerHTML =
      '<span class="datetime-iso">2025-03-15T10:20:30Z</span>';
    legacyFn("Util", "formatDateTimes")();
    expect(formatted).toContain(document.body.innerHTML);
  });

  it("has the legacy constants", () => {
    const util = utilLib.Util as Record<string, unknown>;
    const legacyUtil = legacy["Util"] as Record<string, unknown>;
    for (const name of [
      "HTML_ENTITY_MAP",
      "BARCODE_REGEX",
      "SECURE_URI_REGEX",
      "DATE_OPTIONS",
      "DATE_TIME_OPTIONS",
      "DAY_MILLIS",
      "ISO_DATE_STRING_LENGTH",
      "ERROR_MESSAGES",
    ])
      expect(util[name], name).toEqual(legacyUtil[name]);
    for (const name of [
      "NUMBER_FORMAT",
      "NUMBER_FORMAT_DIFF",
      "DECIMAL_FORMAT",
      "MONTH_DATE_FORMAT",
      "DATE_FORMAT",
      "DATE_TIME_FORMAT",
      "LANGUAGE_NAMES",
    ]) {
      const format = util[name] as { resolvedOptions(): unknown };
      const legacyFormat = legacyUtil[name] as { resolvedOptions(): unknown };
      expect(format.resolvedOptions(), name).toEqual(
        legacyFormat.resolvedOptions(),
      );
    }
  });

  it("defaults to the public API base URL", async () => {
    const urls: string[] = [];
    const api = new utilLib.SC2PulseAPI({
      requestRateLimiter: {
        fetch: (url: string) => {
          urls.push(url);
          return Promise.resolve(new Response("[]"));
        },
      },
    });
    await api.getPatches();
    expect(urls).toEqual(["https://sc2pulse.nephest.com/sc2/api/patches"]);
  });
});
