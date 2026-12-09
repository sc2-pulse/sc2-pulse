import { afterEach, describe, expect, it } from "vitest";
import { NAVIGATION_DIRECTION } from "../../core/domain/enums";
import {
  createCursorMeta,
  disableNext,
  emptyResultMeta,
  paginationButtons,
} from "../../core/domain/pagination";
import type {
  CursorNavigation,
  PaginationButton,
} from "../../core/domain/pagination";
import { loadLegacyScripts } from "./loadLegacyScripts";

interface LegacyPaginationUtil {
  createPagination(
    container: Element,
    sidePageCount: number,
    anchor: string,
  ): void;
  createCursorMeta(
    result: unknown,
    isFirstPage: boolean,
    direction: unknown,
  ): unknown;
  setEmptyResultMeta(meta: object, direction: unknown): void;
}

interface LegacyPagination {
  update(data: unknown): void;
  disableNext(minCount?: number): void;
}

const legacy = loadLegacyScripts(
  ["enum.js", "PaginationUtil.js", "Pagination.js"],
  ["PaginationUtil", "Pagination", "NAVIGATION_DIRECTION"],
) as {
  PaginationUtil: LegacyPaginationUtil;
  Pagination: new (
    selector: string,
    config: unknown,
    onClick: () => void,
  ) => LegacyPagination;
  NAVIGATION_DIRECTION: Record<"FORWARD" | "BACKWARD", unknown>;
};

/** The site's paginations: 0 side buttons, rendered by legacy. */
function renderLegacy(): { pagination: LegacyPagination; links: Element[] } {
  document.body.innerHTML = '<ul class="pagination pagination-test"></ul>';
  const container = document.querySelector(".pagination-test");
  if (container === null) throw new Error("No container");
  legacy.PaginationUtil.createPagination(container, 0, "#anchor");
  const pagination = new legacy.Pagination(".pagination-test", [], () => {
    // no-op
  });
  return { pagination, links: Array.from(container.querySelectorAll("a")) };
}

/** What legacy rendered, in the port's model terms. */
function readLink(link: Element) {
  const params: Record<string, string> = {};
  for (const position of ["before", "after"]) {
    const value = link.getAttribute("data-page-" + position);
    if (value !== null) params[position] = value;
  }
  return {
    label: link.textContent,
    count: Number(link.getAttribute("data-page-count")),
    pageNumber: Number(link.getAttribute("data-page-number")),
    enabled: !(link.parentElement?.classList.contains("disabled") ?? false),
    params,
  };
}

function model(buttons: readonly PaginationButton[]) {
  return buttons.map(({ label, count, pageNumber, enabled, params }) => ({
    label,
    count,
    pageNumber,
    enabled,
    params,
  }));
}

describe("pagination", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each<[CursorNavigation, number, boolean]>([
    [{ before: "b1", after: "a1" }, 2, false],
    [{ before: null, after: "a1" }, 1, false],
    [{ before: "b1", after: null }, 2, true],
    [{}, 1, true],
    [{ before: "b1", after: "a1" }, 3, true],
  ])(
    "buttons of %j, page %d, last %s like legacy",
    (navigation, page, isLastPage) => {
      const { pagination, links } = renderLegacy();
      pagination.update({
        result: [1],
        navigation,
        meta: { page, isLastPage },
      });

      expect(model(paginationButtons(navigation, page, isLastPage))).toEqual(
        links.map(readLink),
      );
    },
  );

  it.each([1, -1, 2])("disableNext(%d) like legacy", (minCount) => {
    const navigation = { before: "b1", after: "a1" };
    const { pagination, links } = renderLegacy();
    pagination.update({
      result: [1],
      navigation,
      meta: { page: 2, isLastPage: false },
    });
    pagination.disableNext(minCount);

    expect(
      model(disableNext(paginationButtons(navigation, 2, false), minCount)),
    ).toEqual(links.map(readLink));
  });

  it.each([
    [null, true],
    [{ result: [], navigation: { after: "a" } }, false],
    [{ result: [1], navigation: { after: null } }, false],
    [{ result: [1], navigation: { after: "a" } }, true],
    [{ result: [1], navigation: { after: "a" } }, false],
  ])("cursor meta of %j, first page %s like legacy", (result, isFirstPage) => {
    for (const direction of ["FORWARD", "BACKWARD"] as const) {
      const meta = createCursorMeta(
        result,
        isFirstPage,
        NAVIGATION_DIRECTION[direction],
      );
      const legacyMeta = legacy.PaginationUtil.createCursorMeta(
        result,
        isFirstPage,
        legacy.NAVIGATION_DIRECTION[direction],
      );
      expect(meta).toEqual(legacyMeta);

      const legacyEmptyMeta = { ...meta };
      legacy.PaginationUtil.setEmptyResultMeta(
        legacyEmptyMeta,
        legacy.NAVIGATION_DIRECTION[direction],
      );
      expect(emptyResultMeta(meta, NAVIGATION_DIRECTION[direction])).toEqual(
        legacyEmptyMeta,
      );
    }
  });
});
