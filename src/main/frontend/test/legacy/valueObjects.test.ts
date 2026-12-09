import { describe, expect, it } from "vitest";
import { loadLegacyScripts } from "./loadLegacyScripts";
import { Cursor } from "../../core/domain/cursor";
import { NAVIGATION_DIRECTION, SORTING_ORDER } from "../../core/domain/enums";
import { SortParameter } from "../../core/domain/sortParameter";
import {
  TeamLegacyId,
  TeamLegacyIdEntry,
  TeamLegacyUid,
} from "../../core/domain/teamLegacyId";

interface Named {
  readonly fullName: string;
}
interface LegacyCursor {
  readonly token: string;
  readonly direction: Named;
}
interface LegacySortParameter {
  readonly field: string;
  readonly order: Named;
  toPrefixedString(): string;
}
interface LegacyPulseObject {
  toPulseString(): string;
}
interface LegacyTeamLegacyUid extends LegacyPulseObject {
  readonly queue: Named;
  readonly teamType: Named;
  readonly region: Named;
  readonly legacyId: LegacyPulseObject & {
    readonly entries: readonly {
      readonly realm: number;
      readonly id: number;
      readonly race: Named | null;
    }[];
  };
}

const legacy = loadLegacyScripts(
  [
    "enum.js",
    "EnumUtil.js",
    "Cursor.js",
    "SortParameter.js",
    "TeamLegacyIdEntry.js",
    "TeamLegacyId.js",
    "TeamLegacyUid.js",
  ],
  [
    "Cursor",
    "SortParameter",
    "TeamLegacyIdEntry",
    "TeamLegacyId",
    "TeamLegacyUid",
    "NAVIGATION_DIRECTION",
    "SORTING_ORDER",
  ],
) as {
  Cursor: {
    fromUrlSearchParams(params: URLSearchParams): LegacyCursor | null;
    fromElementAttributes(
      element: { getAttribute(name: string): string | null },
      prefix?: string,
    ): LegacyCursor | null;
    parseNavigation(navigation: object): Record<string, LegacyCursor>;
  };
  SortParameter: {
    fromPrefixedString(str: string): LegacySortParameter;
  };
  TeamLegacyIdEntry: {
    fromPulseString(str: string): LegacyPulseObject;
  };
  TeamLegacyId: { fromPulseString(str: string): LegacyPulseObject };
  TeamLegacyUid: { fromPulseString(str: string): LegacyTeamLegacyUid };
};

function cursorData(cursor: LegacyCursor | Cursor | null | undefined) {
  return cursor == null
    ? cursor
    : { token: cursor.token, direction: cursor.direction.fullName };
}

function parse<T>(fn: () => T): T | string {
  try {
    return fn();
  } catch (e) {
    return e instanceof Error ? e.message : "unknown error";
  }
}

describe("Cursor", () => {
  it.each([
    "after=a1",
    "before=b1",
    "after=a1&before=b1",
    "before=b1&after=a1",
    "after=",
    "other=1",
    "",
  ])("fromUrlSearchParams(%j)", (query) => {
    const params = new URLSearchParams(query);
    expect(cursorData(Cursor.fromUrlSearchParams(params))).toEqual(
      cursorData(legacy.Cursor.fromUrlSearchParams(params)),
    );
  });

  it.each([
    [{ "data-after": "a1" }, "data-"],
    [{ before: "b1" }, ""],
    [{ before: "b1" }, "data-"],
    [{}, ""],
  ])("fromElementAttributes(%j, %j)", (attributes, prefix) => {
    const element = {
      getAttribute: (name: string) =>
        (attributes as Record<string, string | undefined>)[name] ?? null,
    };
    expect(cursorData(Cursor.fromElementAttributes(element, prefix))).toEqual(
      cursorData(legacy.Cursor.fromElementAttributes(element, prefix)),
    );
  });

  it.each([
    { after: "a1", before: "b1" },
    { after: "a1", before: null },
    { before: "b1" },
    { after: "" },
    {},
  ])("parseNavigation(%j)", (navigation) => {
    const parsed = Cursor.parseNavigation(navigation);
    const legacyParsed = legacy.Cursor.parseNavigation(navigation);
    expect(Object.keys(parsed)).toEqual(Object.keys(legacyParsed));
    for (const direction of Object.values(NAVIGATION_DIRECTION))
      expect(cursorData(parsed[direction.fullName])).toEqual(
        cursorData(legacyParsed[direction.fullName]),
      );
  });
});

describe("SortParameter", () => {
  it.each(["rating", "-rating", "+rating", "-", "+", "", "--rating"])(
    "fromPrefixedString(%j)",
    (str) => {
      const sort = SortParameter.fromPrefixedString(str);
      const legacySort = legacy.SortParameter.fromPrefixedString(str);
      expect(sort.field).toBe(legacySort.field);
      expect(sort.order.fullName).toBe(legacySort.order.fullName);
      expect(sort.toPrefixedString()).toBe(legacySort.toPrefixedString());
    },
  );

  it("toPrefixedString", () => {
    expect(
      new SortParameter("rating", SORTING_ORDER.DESC).toPrefixedString(),
    ).toBe("-rating");
    expect(
      new SortParameter("rating", SORTING_ORDER.ASC).toPrefixedString(),
    ).toBe("rating");
  });
});

describe("TeamLegacyId", () => {
  it.each(["1.2.3", "1.2.", "1.2", "1.2.3.4", "1.2.9", "1.2.x", "2.315071.1"])(
    "TeamLegacyIdEntry.fromPulseString(%j)",
    (str) => {
      expect(
        parse(() => TeamLegacyIdEntry.fromPulseString(str).toPulseString()),
      ).toEqual(
        parse(() =>
          legacy.TeamLegacyIdEntry.fromPulseString(str).toPulseString(),
        ),
      );
    },
  );

  it.each(["1.2.3", "1.2.3~1.4.", "1.2.3~1.4", "1.2.3~~1.4.1"])(
    "TeamLegacyId.fromPulseString(%j)",
    (str) => {
      expect(
        parse(() => TeamLegacyId.fromPulseString(str).toPulseString()),
      ).toEqual(
        parse(() => legacy.TeamLegacyId.fromPulseString(str).toPulseString()),
      );
    },
  );

  it.each([
    "201-0-2-1.315071.3",
    "202-0-1-1.2.1~1.3.2",
    "206-1-5-1.2.~1.3.4",
    "201-0-4-1.2.3",
    "201-0-2",
    "201-0-2-1.2.3-1",
    "207-0-2-1.2.3",
  ])("TeamLegacyUid.fromPulseString(%j)", (str) => {
    const uid = parse(() => TeamLegacyUid.fromPulseString(str));
    const legacyUid = parse(() => legacy.TeamLegacyUid.fromPulseString(str));
    if (typeof uid === "string" || typeof legacyUid === "string") {
      expect(uid).toEqual(legacyUid);
      return;
    }
    expect({
      queue: uid.queue.fullName,
      teamType: uid.teamType.fullName,
      region: uid.region.fullName,
      entries: uid.legacyId.entries.map((e) => [
        e.realm,
        e.id,
        e.race?.fullName,
      ]),
      pulseString: uid.toPulseString(),
    }).toEqual({
      queue: legacyUid.queue.fullName,
      teamType: legacyUid.teamType.fullName,
      region: legacyUid.region.fullName,
      entries: legacyUid.legacyId.entries.map((e) => [
        e.realm,
        e.id,
        e.race?.fullName,
      ]),
      pulseString: legacyUid.toPulseString(),
    });
  });
});
