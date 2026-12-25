import { describe, expect, it } from "vitest";
import {
  tooltipPlacement,
  type TooltipPlacementInput,
} from "./tooltipPlacement";

const BASE: TooltipPlacementInput = {
  mode: "dataXCursorY",
  xAlign: "left",
  yAlign: "bottom",
  caretX: 100,
  caretY: 100,
  width: 50,
  height: 40,
  canvasWidth: 1000,
  canvasHeight: 500,
  canvasLeft: 10,
  canvasTop: 20,
  space: 16,
};

describe("tooltipPlacement", () => {
  it("places data tooltips away from the canvas center", () => {
    // left half: right of the caret; top half: below it
    expect(tooltipPlacement(BASE)).toEqual([
      10 + 100 - 25 + 25 + 24,
      20 + 100 - 40 + 40 + 16,
    ]);
    // right half, bottom half: left of and above the caret
    expect(tooltipPlacement({ ...BASE, caretX: 900, caretY: 400 })).toEqual([
      10 + 900 - 25 - 25 - 16,
      20 + 400 - 40 - 16,
    ]);
  });

  it("uses the align settings for cursor tooltips", () => {
    expect(
      tooltipPlacement({
        ...BASE,
        mode: "cursorXCursorY",
        xAlign: "center",
        yAlign: "center",
      }),
    ).toEqual([10 + 100 - 25, 20 + 100 - 40 + 20]);
  });

  it("places auto-aligned cursor tooltips like data tooltips", () => {
    for (const caret of [
      { caretX: 100, caretY: 100 },
      { caretX: 900, caretY: 400 },
    ])
      expect(
        tooltipPlacement({
          ...BASE,
          ...caret,
          mode: "cursorXCursorY",
          xAlign: "auto",
          yAlign: "auto",
        }),
      ).toEqual(tooltipPlacement({ ...BASE, ...caret }));
  });

  it("keeps tooltips inside the canvas", () => {
    expect(
      tooltipPlacement({ ...BASE, caretX: 0, mode: "cursorXCursorY" })[0],
    ).toBe(0);
    expect(
      tooltipPlacement({
        ...BASE,
        caretX: 990,
        mode: "cursorXCursorY",
        xAlign: "right",
      })[0],
    ).toBe(1000 - 50);
    // not enough room above or below the caret
    expect(
      tooltipPlacement({
        ...BASE,
        caretY: 10,
        mode: "cursorXCursorY",
        yAlign: "top",
      })[1],
    ).toBe(20);
    expect(
      tooltipPlacement({
        ...BASE,
        caretY: 490,
        mode: "cursorXCursorY",
        yAlign: "bottom",
      })[1],
    ).toBe(20 + 500 - 40);
  });
});
