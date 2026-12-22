import { describe, expect, it } from "vitest";
import {
  addAllCollections,
  addObjectColumns,
  addObjects,
  addParams,
  concatObject,
  deleteSearchParams,
  emptyClone,
  forObjectValues,
  groupBy,
  groupByObject,
  mapToUrlSearchParams,
  mergeObjects,
  toMap,
} from "./collections";

const EU_1 = { id: 1, region: "EU", league: 2 };
const US_2 = { id: 2, region: "US", league: 2 };
const EU_3 = { id: 3, region: "EU", league: 3 };
const EU_4 = { id: 4, region: "EU", league: 2 };
const ITEMS = [EU_1, US_2, EU_3, EU_4];

const SUMMANDS = [
  { a: 1, b: null, c: 3 },
  { a: 2, b: null, c: null },
  { a: null, b: null, c: 4 },
];

describe("grouping", () => {
  it("groupBy", () => {
    expect(groupBy(ITEMS, (i) => i.region)).toEqual(
      new Map([
        ["EU", [EU_1, EU_3, EU_4]],
        ["US", [US_2]],
      ]),
    );
  });

  it("groupByObject", () => {
    expect(groupByObject(ITEMS, (i) => [i.region, i.league])).toEqual({
      EU: { 2: { values: [EU_1, EU_4] }, 3: { values: [EU_3] } },
      US: { 2: { values: [US_2] } },
    });
  });

  it("toMap", () => {
    expect(toMap(ITEMS, (i) => i.id)).toEqual(
      new Map([
        [1, EU_1],
        [2, US_2],
        [3, EU_3],
        [4, EU_4],
      ]),
    );
    expect(
      toMap(
        ITEMS,
        (i) => i.id,
        (i) => i.league,
      ),
    ).toEqual(
      new Map([
        [1, 2],
        [2, 2],
        [3, 3],
        [4, 2],
      ]),
    );
  });
});

describe("search params", () => {
  it.each<[Record<string, string[]> | Map<string, string[]>, string]>([
    [{ a: ["1", "2"], b: ["3"] }, "a=1&a=2&b=3"],
    [
      new Map([
        ["x", ["1"]],
        ["y", []],
      ]),
      "x=1",
    ],
    [{}, ""],
  ])("mapToUrlSearchParams(%j)", (map, expected) => {
    expect(mapToUrlSearchParams(map).toString()).toBe(expected);
  });

  it.each([
    [["a", "b"], "x=1&v=a&v=b"],
    [[1, 2], "x=1&v=1&v=2"],
    [[], "x=1"],
    [null, "x=1"],
    [undefined, "x=1"],
  ])("addParams(%j)", (values, expected) => {
    const params = new URLSearchParams("x=1");
    addParams(params, "v", values);
    expect(params.toString()).toBe(expected);
  });

  it.each([
    [undefined, "x=2&y=3"],
    [["x"], "type=ladder&m=1&y=3"],
    [[], "type=ladder&m=1&x=2&y=3"],
  ])("deleteSearchParams(%j)", (names, expected) => {
    const params = new URLSearchParams("type=ladder&m=1&x=2&y=3");
    expect(deleteSearchParams(params, names).toString()).toBe(expected);
  });
});

describe("sums", () => {
  it.each([
    [undefined, { a: 3, b: 0, c: 7 }],
    [["a", "c"], { a: 3, c: 7 }],
    [["a", "missing"], { a: 3, missing: NaN }],
  ])("addObjects(propertyNames: %j)", (names, expected) => {
    expect(addObjects(SUMMANDS, names)).toEqual(expected);
  });

  it.each([
    [
      undefined,
      [
        { a: 1, b: 0, c: 7 },
        { a: 2, b: 0, c: 4 },
      ],
    ],
    [["c"], [{ c: 7 }, { c: 4 }]],
  ])("addObjectColumns(propertyNames: %j)", (names, expected) => {
    const rows = [
      [SUMMANDS[0], SUMMANDS[1]],
      [null, SUMMANDS[2]],
      [SUMMANDS[2], undefined],
    ];
    expect(addObjectColumns(rows, names)).toEqual(expected);
    expect(addObjectColumns([], names)).toEqual([]);
  });

  it.each([
    [
      1,
      [
        { a: 1, c: 3 },
        { a: 2, c: 0 },
        { a: 0, c: 4 },
      ],
    ],
    [
      2,
      [
        { a: 3, c: 3 },
        { a: 0, c: 4 },
      ],
    ],
    [3, [{ a: 3, c: 7 }]],
    [5, [{ a: 3, c: 7 }]],
  ])("mergeObjects(factor: %d)", (factor, expected) => {
    expect(mergeObjects(SUMMANDS, ["a", "c"], factor)).toEqual(expected);
  });
});

describe("objects", () => {
  it("emptyClone", () => {
    expect(emptyClone({ a: 1, b: "x", c: null })).toEqual({
      a: null,
      b: null,
      c: null,
    });
  });

  it("concatObject", () => {
    const nested = { a: 1 };
    const dest: Record<string, unknown> = { arr: [1, 2], obj: nested };
    concatObject(
      { arr: [3], obj: { b: 2 }, val: 5, newArr: [1], newObj: { c: 1 } },
      dest,
    );
    expect(dest).toEqual({
      arr: [1, 2, 3],
      obj: { a: 1, b: 2 },
      val: 5,
      newArr: [1],
      newObj: { c: 1 },
    });
    // merged into the existing object
    expect(dest["obj"]).toBe(nested);
  });

  it("addAllCollections", () => {
    const src = {
      map: new Map([["k2", 2]]),
      arr: [3],
      newMap: new Map([["n", 1]]),
      newArr: [9],
      ignored: 5,
    };
    const dest = { map: new Map([["k1", 1]]), arr: [1, 2] };
    expect(addAllCollections(src, dest)).toEqual({
      map: new Map([
        ["k1", 1],
        ["k2", 2],
      ]),
      arr: [1, 2, 3],
      newMap: new Map([["n", 1]]),
      newArr: [9],
    });
  });

  it("forObjectValues", () => {
    const obj = { a: 1.4, b: { c: 2.6, d: null, e: [1.5, 2.5] }, f: undefined };
    expect(forObjectValues(obj, (v) => Math.round(Number(v)))).toEqual({
      a: 1,
      b: { c: 3, d: null, e: [2, 3] },
      f: undefined,
    });
  });
});
