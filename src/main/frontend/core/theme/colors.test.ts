import { describe, expect, it } from "vitest";
import {
  changeFullRgbaAlpha,
  divideColor,
  randomRgbColorString,
} from "./colors";

describe("colors", () => {
  it.each([
    ["rgba(1,2,3,1)", 0.5, "rgba(1,2,3,0.5)"],
    ["rgba(10, 20, 30, 1)", 0.3, "rgba(10, 20, 30, 0.3)"],
    ["rgb(1,2,3)", 0.5, "rgb(1,2,3)"],
    ["#ffffff", 0.5, "#ffffff"],
  ])("changeFullRgbaAlpha(%j, %d)", (color, alpha, expected) => {
    expect(changeFullRgbaAlpha(color, alpha)).toBe(expected);
  });

  it.each([
    ["rgb(100,200,50)", 2, "rgb(50,100,25)"],
    ["rgba(100, 201, 51, 0.5)", 3, "rgba(33,67,17, 0.5)"],
    ["rgb(1,2,3)", 1.5, "rgb(1,1,2)"],
  ])("divideColor(%j, %d)", (color, divisor, expected) => {
    expect(divideColor(color, divisor)).toBe(expected);
  });

  it("creates a random color", () => {
    const values = [0, 0.5, 0.999];
    expect(randomRgbColorString(() => values.shift() ?? 0)).toBe(
      "rgb(0,127,254)",
    );
  });
});
