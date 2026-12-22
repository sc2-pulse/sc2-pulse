import { Duration } from "luxon";
import type { DurationLikeObject } from "luxon";
import { describe, expect, it } from "vitest";
import { toLargestUnitString } from "./duration";

describe("toLargestUnitString", () => {
  it.each<[DurationLikeObject, number | undefined, string]>([
    [{ milliseconds: 0 }, undefined, "recent"],
    [{ milliseconds: 999 }, undefined, "999 mil"],
    [{ seconds: 59 }, 1, "59 s"],
    [{ minutes: 61 }, undefined, "1 hou"],
    [{ hours: 25 }, 5, "1 days"],
    [{ days: 45 }, undefined, "1 mon"],
    [{ days: 400 }, 10, "1 years"],
    [{ milliseconds: 259200005 }, undefined, "3 day"],
    [{ months: 13 }, undefined, "1 yea"],
  ])("%j, %s", (units, length, expected) => {
    expect(toLargestUnitString(Duration.fromObject(units), length)).toBe(
      expected,
    );
  });
});
