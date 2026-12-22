import { describe, expect, it } from "vitest";
import { LOADING_STATUS } from "./enums";
import { getAllSettledLoadingStatus, throwFirstSettledError } from "./loading";

const FULFILLED: PromiseFulfilledResult<number> = {
  status: "fulfilled",
  value: 1,
};

function rejected(reason: unknown): PromiseRejectedResult {
  return { status: "rejected", reason };
}

describe("settled results", () => {
  it.each([
    ["no results", []],
    ["fulfilled results", [FULFILLED]],
  ])("%s have the fulfilled status", (_, results) => {
    expect(getAllSettledLoadingStatus(results)).toBe(LOADING_STATUS.COMPLETE);
    expect(
      getAllSettledLoadingStatus(results, LOADING_STATUS.IN_PROGRESS),
    ).toBe(LOADING_STATUS.IN_PROGRESS);
  });

  it.each([
    ["an error", [FULFILLED, rejected(new Error("x"))]],
    ["no reason", [rejected(null)]],
  ])("a rejection with %s is an error", (_, results) => {
    expect(getAllSettledLoadingStatus(results)).toBe(LOADING_STATUS.ERROR);
    expect(
      getAllSettledLoadingStatus(results, LOADING_STATUS.IN_PROGRESS),
    ).toBe(LOADING_STATUS.ERROR);
  });

  it("throws the first rejection's reason", () => {
    expect(() => {
      throwFirstSettledError([
        FULFILLED,
        rejected(new Error("first")),
        rejected("second"),
      ]);
    }).toThrow(/^Error: first$/);
    expect(() => {
      throwFirstSettledError([rejected("text")]);
    }).toThrow(/^text$/);
  });

  it("doesn't throw without a reason", () => {
    throwFirstSettledError([FULFILLED]);
    throwFirstSettledError([rejected(null), rejected(undefined)]);
  });
});
