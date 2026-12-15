import { describe, expect, it } from "vitest";
import { NAVIGATION_DIRECTION } from "./enums";
import {
  createCursorMeta,
  emptyResultMeta,
  paginationButtons,
  type CursorMeta,
  type CursorNavigation,
} from "./pagination";

const { FORWARD, BACKWARD } = NAVIGATION_DIRECTION;

describe("paginationButtons", () => {
  it.each<[string, CursorNavigation, number, boolean, boolean[]]>([
    [
      "a middle page",
      { before: "b", after: "a" },
      2,
      false,
      [true, true, true],
    ],
    [
      "the first page",
      { before: null, after: "a" },
      1,
      false,
      [false, false, true],
    ],
    [
      "the last page",
      { before: "b", after: null },
      2,
      true,
      [true, true, false],
    ],
    [
      "after an empty next page",
      { before: "b", after: "a" },
      3,
      true,
      [true, true, false],
    ],
  ])(
    "of %s enable First, < and > as %j; Last never",
    (_, navigation, page, isLastPage, enabled) => {
      const buttons = paginationButtons(navigation, page, isLastPage);

      expect(buttons.map((button) => button.label)).toEqual([
        "First",
        "<",
        ">",
        "Last",
      ]);
      expect(buttons.map((button) => button.enabled)).toEqual([
        ...enabled,
        false,
      ]);
    },
  );

  it("moves by the navigation's cursors; First loads the first page", () => {
    const buttons = paginationButtons({ before: "b", after: "a" }, 2, false);

    expect(
      buttons.map(({ count, pageNumber, params }) => ({
        count,
        pageNumber,
        params,
      })),
    ).toEqual([
      { count: 1, pageNumber: 0, params: {} },
      { count: -1, pageNumber: 2, params: { before: "b" } },
      { count: 1, pageNumber: 2, params: { after: "a" } },
      { count: 1, pageNumber: 2, params: {} },
    ]);
  });
});

describe("createCursorMeta", () => {
  it.each<
    [
      string,
      Parameters<typeof createCursorMeta>[0],
      boolean,
      CursorMeta,
      CursorMeta,
    ]
  >([
    [
      "no result",
      null,
      true,
      { page: 1, pageDiff: 1, isLastPage: true },
      { page: 1, pageDiff: -1, isLastPage: true },
    ],
    [
      "an empty page",
      { result: [], navigation: { after: "a" } },
      false,
      { page: 3, pageDiff: 1, isLastPage: false },
      { page: 1, pageDiff: -1, isLastPage: false },
    ],
    [
      "the last page",
      { result: [1], navigation: { after: null } },
      false,
      { page: 2, pageDiff: 1, isLastPage: true },
      { page: 2, pageDiff: -1, isLastPage: true },
    ],
    [
      "the first page",
      { result: [1], navigation: { after: "a" } },
      true,
      { page: 1, pageDiff: 1, isLastPage: false },
      { page: 1, pageDiff: -1, isLastPage: false },
    ],
  ])("of %s", (_, result, isFirstPage, forward, backward) => {
    expect(createCursorMeta(result, isFirstPage, FORWARD)).toEqual(forward);
    expect(createCursorMeta(result, isFirstPage, BACKWARD)).toEqual(backward);
  });
});

describe("emptyResultMeta", () => {
  const meta: CursorMeta = { page: 2, pageDiff: 1, isLastPage: false };

  it("of an empty next page disables the next pages", () => {
    expect(emptyResultMeta(meta, FORWARD)).toEqual({
      page: 3,
      pageDiff: 1,
      isLastPage: true,
    });
  });

  it("of an empty previous page disables the previous pages", () => {
    expect(emptyResultMeta(meta, BACKWARD)).toEqual({
      page: 1,
      pageDiff: 1,
      isLastPage: false,
    });
  });
});
