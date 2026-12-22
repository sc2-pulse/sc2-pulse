import { describe, expect, it } from "vitest";
import {
  calculatePercentage,
  calculateProgress,
  compareValueArrays,
  compareValues,
  hasNonZeroValues,
  rectContains,
  stDev,
} from "./numbers";

describe("numbers", () => {
  it.each([
    [1, 3, 33],
    [0, 0, NaN],
    [5, 0, Infinity],
    [2, 8, 25],
  ])("calculatePercentage(%d, %d)", (value, total, expected) => {
    expect(calculatePercentage(value, total)).toBe(expected);
  });

  it.each([
    [0, 100, 25, 25],
    [100, 0, 25, 75],
    [10, 10, 10, NaN],
    [-50, 50, 0, 50],
  ])("calculateProgress(%d, %d, %d)", (min, max, value, expected) => {
    expect(calculateProgress(min, max, value)).toBe(expected);
  });

  it.each<[number[], { sample: number; population: number }]>([
    [
      [1, 2, 3, 4],
      { sample: 1.2909944487358056, population: 1.118033988749895 },
    ],
    [[5], { sample: NaN, population: 0 }],
    [[], { sample: -0, population: NaN }],
    [[2, 2, 2], { sample: 0, population: 0 }],
    [
      [1.5, -3, 8, 0.25],
      { sample: 4.615982199561288, population: 3.9975578482368457 },
    ],
  ])("stDev(%j)", (values, { sample, population }) => {
    expect(stDev(values)).toBe(sample);
    expect(stDev(values, true)).toBe(population);
  });

  it.each<[unknown[], boolean]>([
    [[0, 0], false],
    [[0, 1], true],
    [["0", "0.0"], false],
    [["0", "2"], true],
    [[null], true],
    [[undefined, 0], false],
    [["abc", 0], false],
    [[], false],
    [[false, ""], false],
  ])("hasNonZeroValues(%j)", (values, expected) => {
    expect(hasNonZeroValues(values)).toBe(expected);
  });

  // Only the sign of the difference is the contract.
  it.each<[string | number, string | number, number]>([
    [1, 2, -1],
    [10, 9, 1],
    ["10", "9", 1],
    ["10", "9a", -1],
    ["", 1, -1],
    ["b", "a", 1],
    ["a", "a", 0],
    [1.5, "1.5", 0],
  ])("compareValues(%j, %j)", (a, b, sign) => {
    expect(Math.sign(compareValues(a, b))).toBe(sign);
  });

  it.each<[(string | number)[], (string | number)[], number]>([
    [[1, "a"], [1, "b"], -1],
    [[2, "a"], [1, "b"], 1],
    [["x", 3], ["x", 3], 0],
  ])("compareValueArrays(%j, %j)", (a, b, sign) => {
    expect(Math.sign(compareValueArrays(a, b))).toBe(sign);
  });

  it.each([
    [5, 5, true],
    [0, 0, true],
    [10, 20, true],
    [11, 5, false],
    [-1, 5, false],
  ])("rectContains(rect, %d, %d)", (x, y, expected) => {
    const rect = { x: 0, y: 0, width: 10, height: 20 };
    expect(rectContains(rect, x, y)).toBe(expected);
  });
});
