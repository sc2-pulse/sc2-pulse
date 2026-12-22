import { describe, expect, it } from "vitest";
import { DAY_MILLIS } from "../time/clock";
import { createFormats } from "./format";
import {
  calculateAbnormalSeasons,
  indexSeasons,
  maxSeasonId,
  withSeasonMeta,
} from "./seasons";
import type { SeasonData } from "./seasons";

const NOW = Date.parse("2025-03-15T12:00:00Z");
const MONTH_FORMAT = createFormats({
  locale: "en-US",
  timeZone: "UTC",
}).monthDate;

function season(
  region: string,
  pulseSeasonId: number,
  start: string,
  end: string,
): SeasonData {
  return {
    region,
    year: 2020 + Math.floor(pulseSeasonId / 4),
    number: (pulseSeasonId % 4) + 1,
    pulseSeasonId,
    start,
    end,
  };
}

// Newest first, like the API. Season 52 is short, season 55 is current.
const SEASONS: SeasonData[] = [
  ["2025-01-01", "2025-04-01"],
  ["2024-10-01", "2025-01-01"],
  ["2024-07-01", "2024-10-01"],
  ["2024-06-20", "2024-07-01"],
  ["2024-03-01", "2024-06-20"],
].flatMap(([start = "", end = ""], i) => [
  season("US", 55 - i, start, end),
  season("EU", 55 - i, start + "T10:00:00Z", end + "T10:00:00Z"),
  // KR misses the oldest season: the largest region wins.
  ...(i < 4 ? [season("KR", 55 - i, start, end)] : []),
]);

describe("seasons", () => {
  it("describes the current season as of now", () => {
    const start = new Date("2025-01-01T10:00:00Z");
    expect(
      withSeasonMeta(
        season("EU", 55, "2025-01-01T10:00:00Z", "2025-04-01T10:00:00Z"),
        NOW,
        MONTH_FORMAT,
      ),
    ).toEqual({
      region: "EU",
      year: 2033,
      number: 4,
      pulseSeasonId: 55,
      start,
      end: new Date("2025-04-01T10:00:00Z"),
      nowOrEnd: new Date(NOW),
      durationProgress: NOW - start.getTime(),
      daysProgress: (NOW - start.getTime()) / DAY_MILLIS,
      descriptiveName: "2033 season 4 (55) (03/2025)",
    });
  });

  it("describes a past season by its end; plain dates are local", () => {
    const end = new Date(2024, 9, 1);
    expect(
      withSeasonMeta(
        season("US", 53, "2024-07-01", "2024-10-01"),
        NOW,
        createFormats({ locale: "en-US" }).monthDate,
      ),
    ).toMatchObject({
      start: new Date(2024, 6, 1),
      end,
      nowOrEnd: end,
      descriptiveName: "2033 season 2 (53) (10/2024)",
    });
  });

  it("indexes seasons by region and id, using the largest region", () => {
    const index = indexSeasons(SEASONS);
    const ofRegion = (region: string) =>
      SEASONS.filter((s) => s.region === region);
    const byId = (region: string) =>
      new Map(ofRegion(region).map((s) => [s.pulseSeasonId, [s]]));

    // The last one of equally large regions.
    expect(index.seasons).toEqual(ofRegion("EU"));
    expect(index.byId).toEqual(byId("EU"));
    expect(index.byRegion).toEqual(
      new Map([
        ["US", byId("US")],
        ["EU", byId("EU")],
        ["KR", byId("KR")],
      ]),
    );
    expect(maxSeasonId(index.byId)).toBe(55);
  });

  it("finds abnormally short seasons", () => {
    const seasons = SEASONS.filter((s) => s.region === "EU").map((s) =>
      withSeasonMeta(s, NOW, MONTH_FORMAT),
    );
    expect(calculateAbnormalSeasons(seasons)).toEqual(new Set([52]));
  });
});
