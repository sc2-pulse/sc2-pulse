import { describe, expect, it } from "vitest";
import { Cursor } from "../../core/domain/cursor";
import { NAVIGATION_DIRECTION, SORTING_ORDER } from "../../core/domain/enums";
import { SortParameter } from "../../core/domain/sortParameter";
import { InvalidUrlParamsError } from "../../core/domain/urlParams";
import {
  clanCursorQuery,
  clanSearchFilterErrors,
  clanSearchText,
  clanSearchUrlParams,
  clanSort,
  DEFAULT_CLAN_SORT,
  gamesPerActiveMemberPerDay,
  pageCursor,
  parseClanSearchParams,
  submittedClanSearch,
  type ClanSearchParams,
} from "./model";

const EMPTY_FORM =
  "activeMembersMin=&activeMembersMax=&avgRatingMin=&avgRatingMax=" +
  "&gamesPerActiveMemberPerDayMin=&gamesPerActiveMemberPerDayMax=" +
  "&region=&tagOrName=";

function search(
  formParams: string,
  cursor: Cursor | null = null,
  sort = DEFAULT_CLAN_SORT,
): ClanSearchParams {
  return { formParams, sort, cursor };
}

describe("submittedClanSearch", () => {
  it("keeps the fields in form order and sorts by the order field, descending", () => {
    const params = submittedClanSearch([
      ["activeMembersMin", "5"],
      ["region", "EU"],
      ["sortBy", "avgRating"],
      ["tagOrName", ""],
    ]);

    expect(params.formParams).toBe("activeMembersMin=5&region=EU&tagOrName=");
    expect(params.sort.toPrefixedString()).toBe("-avgRating");
    expect(params.cursor).toBeNull();
  });

  it("sorts by active members without an order field (disabled by a tag)", () => {
    const params = submittedClanSearch([["tagOrName", "AURA"]]);

    expect(params.formParams).toBe("tagOrName=AURA");
    expect(params.sort.toPrefixedString()).toBe("-activeMembers");
  });

  it("rejects an unknown order field, also for tag or name searches", () => {
    const params = submittedClanSearch([
      ["tagOrName", "AURA"],
      ["sortBy", "name"],
    ]);

    expect(() => clanSort(params)).toThrow(
      expect.objectContaining({ message: "Invalid parameters: sort=-name" }),
    );
  });
});

describe("clan search URL params", () => {
  it("writes the legacy URL and parses it back", () => {
    const params = search(
      EMPTY_FORM,
      new Cursor("token", NAVIGATION_DIRECTION.FORWARD),
      new SortParameter("members", SORTING_ORDER.DESC),
    );

    const url = clanSearchUrlParams(params);
    const parsed = parseClanSearchParams(url);

    expect(url.toString()).toBe(
      `${EMPTY_FORM}&type=clan-search&after=token&sort=-members`,
    );
    expect(parsed.formParams).toBe(EMPTY_FORM);
    expect(parsed.sort.toPrefixedString()).toBe("-members");
    expect(parsed.cursor?.token).toBe("token");
    expect(parsed.cursor?.direction).toBe(NAVIGATION_DIRECTION.FORWARD);
  });

  it("ignores unknown parameters and defaults a missing sort", () => {
    const parsed = parseClanSearchParams(
      new URLSearchParams("type=clan-search&utm_source=x&tagOrName=AURA&m=1"),
    );

    expect(parsed.formParams).toBe("tagOrName=AURA");
    expect(parsed.sort).toBe(DEFAULT_CLAN_SORT);
    expect(parsed.cursor).toBeNull();
  });

  it.each([
    ["a non-number filter", "activeMembersMin=abc", "activeMembersMin=abc"],
    ["a negative filter", "avgRatingMin=-1", "avgRatingMin=-1"],
    ["a filter above the limit", "avgRatingMax=10000", "avgRatingMax=10000"],
    ["a fraction of members", "activeMembersMax=1.5", "activeMembersMax=1.5"],
    [
      "a max below its min",
      "gamesPerActiveMemberPerDayMin=2&gamesPerActiveMemberPerDayMax=1.5",
      "gamesPerActiveMemberPerDayMax=1.5",
    ],
    ["an unknown region", "region=XX", "region=XX"],
    ["a repeated region", "region=EU&region=KR", "region=EU, region=KR"],
    ["an unknown sort", "sort=-name", "sort=-name"],
    ["two pages", "before=a&after=b", "before=a, after=b"],
  ])("rejects %s, naming it", (_, url, named) => {
    expect(() =>
      parseClanSearchParams(new URLSearchParams(`type=clan-search&${url}`)),
    ).toThrow(InvalidUrlParamsError);
    expect(() =>
      parseClanSearchParams(new URLSearchParams(`type=clan-search&${url}`)),
    ).toThrow(`Invalid parameters: ${named}`);
  });

  it("accepts empty filters and numbers as number inputs submit them", () => {
    expect(() =>
      parseClanSearchParams(
        new URLSearchParams(
          "activeMembersMin=&avgRatingMin=1e3&gamesPerActiveMemberPerDayMax=.5",
        ),
      ),
    ).not.toThrow();
  });
});

describe("clanSearchText", () => {
  it.each([
    ["tagOrName=+AURA+", "AURA"],
    ["tagOrName=++", null],
    ["tagOrName=", null],
    ["region=EU", null],
  ])("%s searches by %s", (formParams, expected) => {
    expect(clanSearchText(search(formParams))).toBe(expected);
  });
});

describe("clanCursorQuery", () => {
  it("sends filled filters, the region, the sort and the cursor", () => {
    expect(
      clanCursorQuery(
        search(
          "activeMembersMin=5&activeMembersMax=&avgRatingMax=" +
            "&gamesPerActiveMemberPerDayMin=0.5&region=EU&tagOrName=",
          new Cursor("token", NAVIGATION_DIRECTION.BACKWARD),
          new SortParameter("avgRating", SORTING_ORDER.ASC),
        ),
      ),
    ).toEqual({
      activeMembersMin: 5,
      gamesPerActiveMemberPerDayMin: 0.5,
      region: "EU",
      sort: "avgRating",
      before: "token",
    });
  });

  it("rejects invalid form fields", () => {
    expect(() => clanCursorQuery(search("activeMembersMin=abc"))).toThrow(
      "Invalid parameters: activeMembersMin=abc",
    );
  });
});

describe("clanSearchFilterErrors", () => {
  it("accepts empty and ordered ranges", () => {
    expect(
      clanSearchFilterErrors([
        { prefix: "activeMembers", min: "5", max: "" },
        { prefix: "avgRating", min: "3000", max: "3000" },
        { prefix: "gamesPerActiveMemberPerDay", min: "0.5", max: "1" },
      ]),
    ).toBe("");
  });

  it("names every max below its min, numerically", () => {
    expect(
      clanSearchFilterErrors([
        { prefix: "activeMembers", min: "10", max: "9" },
        { prefix: "gamesPerActiveMemberPerDay", min: "1.5", max: "1" },
      ]),
    ).toBe(
      "Active members Max must be greater than or equal to Active members Min. " +
        "Games per active member per day Max must be greater than or equal to " +
        "Games per active member per day Min",
    );
  });
});

describe("gamesPerActiveMemberPerDay", () => {
  const clan = { region: "EU", tag: "AURA" } as const;

  it("divides games by active members and the stats period", () => {
    expect(
      gamesPerActiveMemberPerDay({ ...clan, games: 600, activeMembers: 5 }),
    ).toBe(2);
  });

  it.each([
    ["unknown games", { games: null, activeMembers: 5 }],
    ["no active members", { games: 600, activeMembers: 0 }],
  ])("is unknown with %s", (_, stats) => {
    expect(gamesPerActiveMemberPerDay({ ...clan, ...stats })).toBeNull();
  });
});

describe("pageCursor", () => {
  it("is the button's cursor; First has none", () => {
    const cursor = pageCursor({ before: "token" });

    expect(cursor?.token).toBe("token");
    expect(cursor?.direction).toBe(NAVIGATION_DIRECTION.BACKWARD);
    expect(pageCursor({})).toBeNull();
  });
});
