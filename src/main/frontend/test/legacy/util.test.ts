import { describe, expect, it } from "vitest";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import * as collections from "../../core/domain/collections";
import { TEAM_FORMAT, TEAM_TYPE } from "../../core/domain/enums";
import * as ladder from "../../core/domain/ladder";
import * as numbers from "../../core/domain/numbers";
import * as player from "../../core/domain/player";
import * as strings from "../../core/domain/strings";
import * as isoDate from "../../core/time/isoDate";
import { loadLegacyScripts } from "./loadLegacyScripts";

type LegacyFunction = (...args: never[]) => unknown;

const legacy = loadLegacyScripts(
  ["enum.js", "EnumUtil.js", "Util.js"],
  ["Util", "TEAM_FORMAT", "TEAM_TYPE"],
  {
    SC2Restful: { GM_COUNT: ladder.GRANDMASTER_TEAM_COUNT },
    FAKE_NAME: SERVER_CONSTANTS.fakeName,
  },
) as {
  Util: Record<string, LegacyFunction>;
  TEAM_FORMAT: Record<string, object>;
  TEAM_TYPE: Record<string, object>;
};

/** Calls a legacy Util method; typed loosely because legacy is untyped. */
function legacyUtil(method: string, ...args: unknown[]): unknown {
  const fn = legacy.Util[method];
  if (fn === undefined) throw new Error("No legacy Util." + method);
  return Reflect.apply(fn, legacy.Util, args);
}

/**
 * Port result vs legacy result. Throwing counts as a result; messages are
 * ignored because legacy errors are often incidental TypeErrors.
 */
function expectSameResult(
  port: () => unknown,
  method: string,
  args: unknown[],
) {
  const run = (fn: () => unknown) => {
    try {
      return { value: fn() };
    } catch {
      return { threw: true };
    }
  };
  expect(run(port)).toEqual(run(() => legacyUtil(method, ...args)));
}

const STRINGS = [
  "",
  "abc",
  "some-kebab-case",
  "SOME_SNAKE_CASE",
  "camelCaseString",
  "HTMLParser",
  "getHTTPResponseCode",
  "  _under_score_  ",
  "MiXeD-case_value",
];

describe("strings", () => {
  it.each(STRINGS)("case conversions of %j", (str) => {
    expectSameResult(
      () => strings.kebabCaseToCamelCase(str),
      "kebabCaseToCamelCase",
      [str],
    );
    expectSameResult(
      () => strings.camelCaseToKebabCase(str),
      "camelCaseToKebabCase",
      [str],
    );
    expectSameResult(
      () => strings.snakeCaseToCamelCase(str),
      "snakeCaseToCamelCase",
      [str],
    );
    expectSameResult(
      () => strings.translateUnderscore(str),
      "translateUnderscore",
      [str],
    );
    expectSameResult(() => strings.encodeSpace(str), "encodeSpace", [str]);
  });

  it.each(["a b&c=d", "ü ö", "+%"])("encodeSpace(%j)", (str) => {
    expectSameResult(() => strings.encodeSpace(str), "encodeSpace", [str]);
  });

  it.each([
    ["ab", ["abcd", "a"], "."],
    ["", ["xyz"], " "],
    ["abc", ["abc"], "-"],
  ] as const)("addStringTail(%j, %j, %j)", (str, strs, tail) => {
    expectSameResult(
      () => strings.addStringTail(str, strs, tail),
      "addStringTail",
      [str, strs, tail],
    );
  });

  it("addStringTail keeps longer strings (legacy throws a RangeError)", () => {
    expect(strings.addStringTail("abcd", ["ab"], "-")).toBe("abcd");
  });

  it.each(["UA", "us", "KR"])("countryCodeToEmoji(%j)", (iso) => {
    expectSameResult(
      () => strings.countryCodeToEmoji(iso),
      "countryCodeToEmoji",
      [iso],
    );
  });
});

describe("numbers", () => {
  it.each([
    [1, 3],
    [0, 0],
    [5, 0],
    [2, 8],
  ])("calculatePercentage(%d, %d)", (value, total) => {
    expectSameResult(
      () => numbers.calculatePercentage(value, total),
      "calculatePercentage",
      [value, total],
    );
  });

  it.each([
    [0, 100, 25],
    [100, 0, 25],
    [10, 10, 10],
    [-50, 50, 0],
  ])("calculateProgress(%d, %d, %d)", (min, max, value) => {
    expectSameResult(
      () => numbers.calculateProgress(min, max, value),
      "calculateProgress",
      [min, max, value],
    );
  });

  it.each([[[1, 2, 3, 4]], [[5]], [[]], [[2, 2, 2]], [[1.5, -3, 8, 0.25]]])(
    "stDev(%j)",
    (values) => {
      for (const population of [false, true])
        expectSameResult(() => numbers.stDev(values, population), "stDev", [
          values,
          population,
        ]);
    },
  );

  it.each([
    [[0, 0]],
    [[0, 1]],
    [["0", "0.0"]],
    [["0", "2"]],
    [[null]],
    [[undefined, 0]],
    [["abc", 0]],
    [[]],
    [[false, ""]],
  ])("hasNonZeroValues(%j)", (values) => {
    expectSameResult(
      () => numbers.hasNonZeroValues(values),
      "hasNonZeroValues",
      [values],
    );
  });

  it.each([
    [1, 2],
    [10, 9],
    ["10", "9"],
    ["10", "9a"],
    ["", 1],
    ["b", "a"],
    ["a", "a"],
    [1.5, "1.5"],
  ] as const)("compareValues(%j, %j)", (a, b) => {
    // A signed difference; only the sign is the contract.
    expect(Math.sign(numbers.compareValues(a, b))).toBe(
      Math.sign(Number(legacyUtil("compareValues", a, b))),
    );
  });

  it.each([
    [
      [1, "a"],
      [1, "b"],
    ],
    [
      [2, "a"],
      [1, "b"],
    ],
    [
      ["x", 3],
      ["x", 3],
    ],
  ])("compareValueArrays(%j, %j)", (a, b) => {
    expect(Math.sign(numbers.compareValueArrays(a, b))).toBe(
      Math.sign(Number(legacyUtil("compareValueArrays", a, b))),
    );
  });

  it.each([
    [5, 5],
    [0, 0],
    [10, 20],
    [11, 5],
    [-1, 5],
  ])("rectContains(rect, %d, %d)", (x, y) => {
    const rect = { x: 0, y: 0, width: 10, height: 20 };
    expectSameResult(() => numbers.rectContains(rect, x, y), "rectContains", [
      rect,
      x,
      y,
    ]);
  });
});

describe("collections", () => {
  const items = [
    { id: 1, region: "EU", league: 2 },
    { id: 2, region: "US", league: 2 },
    { id: 3, region: "EU", league: 3 },
    { id: 4, region: "EU", league: 2 },
  ];

  it("groupBy", () => {
    expectSameResult(
      () => collections.groupBy(items, (i) => i.region),
      "groupBy",
      [items, (i: (typeof items)[number]) => i.region],
    );
  });

  it("groupByObject", () => {
    const pathGetter = (i: (typeof items)[number]) => [i.region, i.league];
    expectSameResult(
      () => collections.groupByObject(items, pathGetter),
      "groupByObject",
      [items, pathGetter],
    );
  });

  it("toMap", () => {
    expectSameResult(() => collections.toMap(items, (i) => i.id), "toMap", [
      items,
      (i: (typeof items)[number]) => i.id,
    ]);
    const valueMapper = (i: (typeof items)[number]) => i.league;
    expectSameResult(
      () => collections.toMap(items, (i) => i.id, valueMapper),
      "toMap",
      [items, (i: (typeof items)[number]) => i.id, valueMapper],
    );
  });

  it.each([
    { a: ["1", "2"], b: ["3"] },
    new Map([
      ["x", ["1"]],
      ["y", []],
    ]),
    {},
  ])("mapToUrlSearchParams(%j)", (map) => {
    expect(collections.mapToUrlSearchParams(map).toString()).toBe(
      String(legacyUtil("mapToUrlSearchParams", map)),
    );
  });

  it.each([[["a", "b"]], [[1, 2]], [[]], [null], [undefined]])(
    "addParams(%j)",
    (values) => {
      const params = new URLSearchParams("x=1");
      const legacyParams = new URLSearchParams("x=1");
      collections.addParams(params, "v", values);
      legacyUtil("addParams", legacyParams, "v", values);
      expect(params.toString()).toBe(legacyParams.toString());
    },
  );

  it.each([[undefined], [["x"]], [[]]])("deleteSearchParams(%j)", (names) => {
    const query = "type=ladder&m=1&x=2&y=3";
    const params = collections.deleteSearchParams(
      new URLSearchParams(query),
      names,
    );
    const legacyParams = legacyUtil(
      "deleteSearchParams",
      new URLSearchParams(query),
      names,
    );
    expect(params.toString()).toBe(String(legacyParams));
  });

  const numericObjects = [
    { a: 1, b: null, c: 3 },
    { a: 2, b: null, c: null },
    { a: null, b: null, c: 4 },
  ];

  it.each([[undefined], [["a", "c"]], [["a", "missing"]]])(
    "addObjects(propertyNames: %j)",
    (names) => {
      expectSameResult(
        () => collections.addObjects(numericObjects, names),
        "addObjects",
        [numericObjects, names],
      );
    },
  );

  it.each([[undefined], [["c"]]])(
    "addObjectColumns(propertyNames: %j)",
    (names) => {
      const rows = [
        [numericObjects[0], numericObjects[1]],
        [null, numericObjects[2]],
        [numericObjects[2], undefined],
      ];
      expectSameResult(
        () => collections.addObjectColumns(rows, names),
        "addObjectColumns",
        [rows, names],
      );
      expectSameResult(
        () => collections.addObjectColumns([], names),
        "addObjectColumns",
        [[], names],
      );
    },
  );

  it.each([1, 2, 3, 5])("mergeObjects(factor: %d)", (factor) => {
    expectSameResult(
      () => collections.mergeObjects(numericObjects, ["a", "c"], factor),
      "mergeObjects",
      [numericObjects, ["a", "c"], factor],
    );
  });

  it("emptyClone", () => {
    expectSameResult(
      () => collections.emptyClone({ a: 1, b: "x", c: null }),
      "emptyClone",
      [{ a: 1, b: "x", c: null }],
    );
  });

  it("concatObject", () => {
    const create = () => {
      const dest: Record<string, unknown> = { arr: [1, 2], obj: { a: 1 } };
      return {
        src: { arr: [3], obj: { b: 2 }, val: 5, newArr: [1], newObj: { c: 1 } },
        dest,
      };
    };
    const port = create();
    const legacyArgs = create();
    collections.concatObject(port.src, port.dest);
    legacyUtil("concatObject", legacyArgs.src, legacyArgs.dest);
    expect(port.dest).toEqual(legacyArgs.dest);
  });

  it("concatObject merges into the existing object", () => {
    const nested = { a: 1 };
    collections.concatObject({ obj: { b: 2 } }, { obj: nested });
    expect(nested).toEqual({ a: 1, b: 2 });
  });

  it("addAllCollections", () => {
    const create = () => ({
      src: {
        map: new Map([["k2", 2]]),
        arr: [3],
        newMap: new Map([["n", 1]]),
        newArr: [9],
        ignored: 5,
      },
      dest: { map: new Map([["k1", 1]]), arr: [1, 2] },
    });
    const port = create();
    const legacyArgs = create();
    expect(collections.addAllCollections(port.src, port.dest)).toEqual(
      legacyUtil("addAllCollections", legacyArgs.src, legacyArgs.dest),
    );
  });

  it("forObjectValues", () => {
    const create = () => ({
      a: 1.4,
      b: { c: 2.6, d: null, e: [1.5, 2.5] },
      f: undefined,
    });
    const mapper = (v: unknown) => Math.round(Number(v));
    expect(collections.forObjectValues(create(), mapper)).toEqual(
      legacyUtil("forObjectValues", create(), mapper),
    );
  });
});

describe("player", () => {
  it.each([
    ["Serral#123", null, "Serral#456"],
    ["lIlIlI#123", null, "Real#456"],
    ["lIlIlI#123", null, "f#456"],
    ["lIlIlI#123", "Pro", "f#456"],
    ["Name#1", undefined, "Tag#1"],
  ])("needToUnmaskName(%j, %j, %j)", (name, proNickname, battleTag) => {
    const maskedName = name.substring(0, name.indexOf("#"));
    expectSameResult(
      () => player.needToUnmaskName(maskedName, proNickname, battleTag),
      "needToUnmaskName",
      [maskedName, proNickname, battleTag],
    );
  });

  it.each([
    { character: { name: "Serral#123" }, account: { battleTag: "S#1" } },
    {
      character: { name: "lIlIlI#123" },
      account: { battleTag: "Real#456" },
      clan: { tag: "CLAN" },
    },
    {
      character: { name: "lIlIlI#123" },
      account: { battleTag: "f#456" },
      clan: null,
    },
    {
      character: { name: "lIlIlI#123" },
      account: { battleTag: "Real#456" },
      clan: { tag: "CLAN" },
      proNickname: "Pro",
      proTeam: "Team",
    },
    {
      character: { name: "Name#1" },
      account: { battleTag: "Tag#1" },
      clan: { tag: "CLAN" },
      proNickname: "Pro",
      proTeam: null,
    },
    { character: { name: "NoHash" }, account: { battleTag: "Tag#1" } },
  ])("unmaskName(%j)", (member) => {
    expectSameResult(() => player.unmaskName(member), "unmaskName", [member]);
  });

  it.each(["f#1", "F#1", "f", "fake#1", "a#1"])(
    "isFakeBattleTag(%j)",
    (battleTag) => {
      expectSameResult(
        () => player.isFakeBattleTag(battleTag),
        "isFakeBattleTag",
        [battleTag],
      );
    },
  );

  it.each(["f", "name", ""])("convertFakeName(%j)", (name) => {
    const member = { character: { id: 42 } };
    expectSameResult(
      () => player.convertFakeName(member, name),
      "convertFakeName",
      [member, name],
    );
  });

  it.each([0, 1, null, undefined, 100])("isUndefinedRank(%j)", (rank) => {
    expectSameResult(() => player.isUndefinedRank(rank), "isUndefinedRank", [
      rank,
    ]);
  });
});

describe("ladder", () => {
  it.each([
    [1, 1000],
    [200, 1000],
    [201, 300000],
    [3000, 300000],
    [150000, 300000],
    [299999, 300000],
    [300000, 300000],
    [300001, 300000],
  ])("getLeagueRange(%d, %d)", (rank, teamCount) => {
    expectSameResult(
      () => ladder.getLeagueRange(rank, teamCount),
      "getLeagueRange",
      [rank, teamCount],
    );
  });

  it.each(["TvZ", "pvp", "ZvR", "XvZ", "T"])("parseMatchUp(%j)", (matchUp) => {
    expectSameResult(() => ladder.parseMatchUp(matchUp), "parseMatchUp", [
      matchUp,
    ]);
  });

  it("matchUpComparator", () => {
    const matchUps = ["ZvT", "TvZ", "PvP", "TvT", "ZvZ", "PvT", "RvR", "TvP"];
    expect(matchUps.toSorted(ladder.matchUpComparator)).toEqual(
      matchUps.toSorted((a, b) =>
        Number(legacyUtil("matchUpComparator", a, b)),
      ),
    );
  });

  it.each(Object.keys(TEAM_FORMAT) as (keyof typeof TEAM_FORMAT)[])(
    "getTeamFormatAndTeamTypeString(%s)",
    (format) => {
      for (const type of Object.keys(TEAM_TYPE) as (keyof typeof TEAM_TYPE)[])
        expect(
          ladder.getTeamFormatAndTeamTypeString(
            TEAM_FORMAT[format],
            TEAM_TYPE[type],
          ),
        ).toBe(
          legacyUtil(
            "getTeamFormatAndTeamTypeString",
            legacy.TEAM_FORMAT[format],
            legacy.TEAM_TYPE[type],
          ),
        );
    },
  );

  it.each([
    [1, 100, 0],
    [3, 25, 7],
  ])("calculateRank(page %d, perPage %d, index %d)", (page, perPage, index) => {
    const meta = { page, perPage };
    expectSameResult(() => ladder.calculateRank(meta, index), "calculateRank", [
      { meta },
      index,
    ]);
  });
});

describe("isoDate", () => {
  it.each([
    "2020-01-31",
    "2024-02-29",
    "2020-13-01",
    "2020-01",
    "2020-01-31T10:20:30Z",
    "2020-01-31T10:20:30.123+02:00",
    "invalid",
  ])("parse %j", (str) => {
    for (const [port, method] of [
      [isoDate.parseIsoDate, "parseIsoDate"],
      [isoDate.parseIsoDateTime, "parseIsoDateTime"],
      [isoDate.parseIsoDateOrDateTime, "parseIsoDateOrDateTime"],
    ] as const)
      expect(port(str).getTime()).toEqual(
        (legacyUtil(method, str) as Date).getTime(),
      );
  });
});
