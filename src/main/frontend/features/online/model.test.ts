import { Settings } from "luxon";
import { afterEach, describe, expect, it } from "vitest";
import type { LadderSeasonState } from "../../core/queries/seasonState";
import {
  exclusiveEnd,
  inclusiveDate,
  onlineChartTable,
  onlineSearchParams,
  parseOnlineForm,
  parseOnlineParams,
} from "./model";

const DEFAULT_ZONE = Settings.defaultZone;

afterEach(() => {
  Settings.defaultZone = DEFAULT_ZONE;
});

function state(
  region: "US" | "EU" | "KR" | "CN",
  periodStart: string,
  playerCount: number,
  gamesPlayed: number | null,
): LadderSeasonState {
  return {
    season: {
      battlenetId: 1,
      id: 1,
      region,
      year: 2020,
      number: 1,
      start: "2020-01-01",
      end: "2020-02-01",
    },
    seasonState: {
      periodStart,
      playerCount,
      gamesPlayed,
      seasonId: 1,
      totalGamesPlayed: 0,
    },
  };
}

describe("online model", () => {
  it("reads and writes the legacy URL", () => {
    const params = { to: 1578009600000, period: "WEEK" } as const;
    const search = onlineSearchParams(params);
    expect(search.toString()).toBe("to=1578009600000&period=WEEK&type=online");
    expect(parseOnlineParams(search)).toEqual(params);
  });

  it.each([
    ["type=online", "Invalid parameters: to (missing), period (missing)"],
    ["type=online&to=1&period=YEAR", "Invalid parameters: period=YEAR"],
    ["type=online&to=x&period=DAY", "Invalid parameters: to=x"],
  ])("rejects %s", (search, message) => {
    expect(() => parseOnlineParams(new URLSearchParams(search))).toThrow(
      expect.objectContaining({ message }),
    );
  });

  it("reads the form fields: the inclusive last day", () => {
    expect(
      parseOnlineForm(new URLSearchParams("to=2020-01-02&period=DAY")),
    ).toEqual({ to: exclusiveEnd("2020-01-02"), period: "DAY" });
  });

  it.each([
    ["to=&period=DAY", "Invalid parameters: to="],
    ["to=2020-02-30&period=DAY", "Invalid parameters: to=2020-02-30"],
    ["to=1578009600000&period=DAY", "Invalid parameters: to=1578009600000"],
    ["to=2020-01-02", "Invalid parameters: period (missing)"],
  ])("rejects the form fields %s", (fields, message) => {
    expect(() => parseOnlineForm(new URLSearchParams(fields))).toThrow(
      expect.objectContaining({ message }),
    );
  });

  it.each(["UTC", "America/New_York", "Asia/Tokyo"])(
    "ends the picked day at the next local midnight in %s",
    (zone) => {
      Settings.defaultZone = zone;
      const to = exclusiveEnd("2020-01-02");
      expect(new Date(to).toLocaleString("sv", { timeZone: zone })).toBe(
        "2020-01-03 00:00:00",
      );
      expect(inclusiveDate(to)).toBe("2020-01-02");
    },
  );

  it("builds a dataset per region in legacy order, a row per period", () => {
    const table = onlineChartTable(
      [
        state("KR", "2020-01-01T00:00:00Z", 3, 30),
        state("US", "2020-01-01T00:00:00Z", 1, -5),
        state("US", "2020-01-02T00:00:00Z", 2, null),
      ],
      "gamesPlayed",
    );

    expect(table.headers).toEqual(["us", "kr"]);
    expect(table.rowHeaders).toEqual([
      Date.parse("2020-01-01T00:00:00Z"),
      Date.parse("2020-01-02T00:00:00Z"),
    ]);
    // Negative deltas show as 0, unknown counts and missing regions as gaps.
    expect(table.values).toEqual([
      [0, null],
      [30, null],
    ]);
  });
});
