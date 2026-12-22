import { describe, expect, it } from "vitest";
import {
  currentIsoDateString,
  currentIsoDateTimeString,
  fixedClock,
} from "./clock";

describe("current ISO strings", () => {
  it.each([
    ["2025-03-15T23:59:59.999Z", "2025-03-15"],
    ["2024-02-29T00:00:00.000Z", "2024-02-29"],
  ])("at %s are in UTC", (now, date) => {
    const clock = fixedClock(Date.parse(now));
    expect(currentIsoDateString(clock)).toBe(date);
    expect(currentIsoDateTimeString(clock)).toBe(now);
  });
});
