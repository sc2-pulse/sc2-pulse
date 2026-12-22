import { describe, expect, it } from "vitest";
import {
  parseIsoDate,
  parseIsoDateOrDateTime,
  parseIsoDateTime,
} from "./isoDate";

describe("isoDate", () => {
  it.each([
    ["2020-01-31", new Date(2020, 0, 31)],
    ["2024-02-29", new Date(2024, 1, 29)],
    // overflows into the next year
    ["2020-13-01", new Date(2021, 0, 1)],
  ])("parses the date %j as local midnight", (str, expected) => {
    expect(parseIsoDate(str)).toEqual(expected);
    expect(parseIsoDateOrDateTime(str)).toEqual(expected);
  });

  it.each([
    ["2020-01-31T10:20:30Z", Date.UTC(2020, 0, 31, 10, 20, 30)],
    ["2020-01-31T10:20:30.123+02:00", Date.UTC(2020, 0, 31, 8, 20, 30, 123)],
    ["2020-01", Date.UTC(2020, 0, 1)],
    ["invalid", NaN],
  ])("parses the date-time %j", (str, expected) => {
    expect(parseIsoDateTime(str).getTime()).toBe(expected);
    expect(parseIsoDateOrDateTime(str).getTime()).toBe(expected);
  });

  it.each(["2020-01", "invalid"])("%j isn't a date", (str) => {
    expect(parseIsoDate(str).getTime()).toBeNaN();
  });
});
