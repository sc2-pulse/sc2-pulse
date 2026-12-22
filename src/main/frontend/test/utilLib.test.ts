// The public contract of the ESM util bundle (util-lib.ts): export names,
// members and enum values. External sites depend on it, so a failure means a
// breaking change; the fixture was recorded from the original scripts.

import { afterEach, describe, expect, it } from "vitest";
import * as utilLib from "../util-lib";
import contract from "./fixtures/util-lib-contract.json";

const lib: Readonly<Record<string, unknown>> = { ...utilLib };

/** The value as in the fixture: Sets as `{ $set: [...] }`. */
function toJson(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_, v: unknown) => {
      if (v instanceof Set) return { $set: [...(v as Set<unknown>)] };
      if (v instanceof Map) return Object.fromEntries(v) as unknown;
      return v instanceof RegExp ? String(v) : v;
    }),
  ) as unknown;
}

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

describe("util bundle contract", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    document.cookie = "XSRF-TOKEN=; max-age=0";
    localStorage.clear();
  });

  it("exports the contract's names", () => {
    expect(Object.keys(utilLib).sort()).toEqual(Object.keys(contract.members));
  });

  it.each(Object.entries(contract.members))(
    "%s has the contract's members",
    (name, members) => {
      expect(memberNames(lib[name])).toEqual(members);
    },
  );

  it.each(Object.entries(contract.enums))(
    "enum %s has the contract's values",
    (name, values) => {
      expect(toJson(lib[name])).toEqual(values);
      expect(Object.keys(lib[name] as object)).toEqual(Object.keys(values));
    },
  );

  it.each(Object.entries(contract.utilConstants))(
    "Util.%s has the contract's value",
    (name, value) => {
      expect(toJson(Reflect.get(utilLib.Util, name))).toEqual(value);
    },
  );

  it("reads clan stats by CLAN_CURSOR", () => {
    const stats = {
      activeMembers: 12,
      avgRating: 4321,
      games: 9000,
      members: 40,
    };
    expect(
      Object.fromEntries(
        Object.entries(utilLib.CLAN_CURSOR).map(([key, { getter }]) => [
          key,
          getter(stats),
        ]),
      ),
    ).toEqual({
      ACTIVE_MEMBERS: 12,
      AVG_RATING: 4321,
      GAMES_PER_ACTIVE_MEMBER_PER_DAY: 12.5,
      MEMBERS: 40,
    });
  });

  it("creates clan member event icons", () => {
    expect(
      Object.fromEntries(
        Object.entries(utilLib.CLAN_MEMBER_EVENT_TYPE).map(([key, type]) => [
          key,
          { ...type, createElement: type.createElement().outerHTML },
        ]),
      ),
    ).toEqual({
      JOIN: {
        name: "join",
        description: "Joined",
        createElement:
          '<span class="text-success icofont-arrow-right" title="Joined"></span>',
        order: 1,
      },
      LEAVE: {
        name: "leave",
        description: "Left",
        createElement:
          '<span class="text-danger icofont-arrow-left" title="Left"></span>',
        order: 2,
      },
    });
  });

  it("escapes HTML", () => {
    expect(utilLib.Util.escapeHtml(`<a href="/x?a=1&b='2'">\``)).toBe(
      "&lt;a href&#x3D;&quot;&#x2F;x?a&#x3D;1&amp;b&#x3D;&#39;2&#39;&quot;&gt;&#x60;",
    );
    expect(utilLib.Util.escapeHtml(12)).toBe("12");
  });

  it("looks enums up loosely", () => {
    const { EnumUtil, REGION, TEAM_FORMAT } = utilLib;
    expect(EnumUtil.enumOfId("2", REGION)).toBe(REGION.EU);
    expect(EnumUtil.enumOfName("nope", REGION, false)).toBeNull();
    expect(EnumUtil.enumOfProperty("memberCount", "2", TEAM_FORMAT)).toBe(
      TEAM_FORMAT._2V2,
    );

    expect(EnumUtil.enumOfStoredFullName("region", REGION, null)).toBeNull();
    localStorage.setItem("region", "eu");
    expect(EnumUtil.enumOfStoredFullName("region", REGION, null)).toBe(
      REGION.EU,
    );
  });

  it("adapts Util signatures", () => {
    const { Util } = utilLib;
    expect(Util.calculateRank({ meta: { page: 3, perPage: 50 } }, 4)).toBe(105);
    expect(Util.getCookie("XSRF-TOKEN")).toBe("");
    document.cookie = "XSRF-TOKEN=token";
    expect(Util.addCsrfHeader({ method: "POST" })).toEqual({
      method: "POST",
      headers: { "X-XSRF-TOKEN": "token" },
    });
    expect(Util.getCurrentPathInContext()).toBe(location.pathname);
    expect(Util.getPreferredLanguages()).toEqual(navigator.languages);
    const src = { a: 1 };
    expect(Util.cloneObject(src)).not.toBe(src);
    expect(Util.cloneObject(src)).toEqual(src);
  });

  it("reads the page's form and formats its dates", () => {
    document.body.innerHTML =
      '<form id="form-ladder"><input name="q" value="a b"><input name="r" value="1"></form>' +
      '<span class="datetime-iso">2025-03-15T10:20:30Z</span>';
    expect(utilLib.Util.getFormParameters()).toBe("q=a+b&r=1");

    utilLib.Util.formatDateTimes();
    expect(document.querySelector("span")?.textContent).toBe(
      utilLib.Util.DATE_TIME_FORMAT.format(new Date("2025-03-15T10:20:30Z")),
    );
  });

  it("formats in the browser's locale", () => {
    const { Util } = utilLib;
    expect(navigator.language).toBe("en-US");
    expect(Util.NUMBER_FORMAT.format(-9876.5432)).toBe("-9,876.543");
    expect(Util.NUMBER_FORMAT_DIFF.format(1234.5)).toBe("+1,234.5");
    expect(Util.DECIMAL_FORMAT.format(0.005)).toBe("0.01");
    const date = new Date(2025, 2, 15, 13, 14, 15);
    expect(Util.MONTH_DATE_FORMAT.format(date)).toBe("03/2025");
    expect(Util.DATE_FORMAT.format(date)).toBe("03/15/2025");
    expect(Util.DATE_TIME_FORMAT.format(date)).toBe("03/15/2025, 01:14:15 PM");
    expect(Util.LANGUAGE_NAMES.resolvedOptions().type).toBe("language");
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
