import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFormats } from "../../core/domain/format";
import {
  calculateAbnormalSeasons,
  indexSeasons,
  maxSeasonId,
  withSeasonMeta,
} from "../../core/domain/seasons";
import type { SeasonData } from "../../core/domain/seasons";
import { loadLegacyScripts } from "./loadLegacyScripts";

const NOW = Date.parse("2025-03-15T12:00:00Z");
const MONTH_FORMAT = createFormats({ locale: navigator.language }).monthDate;

interface LegacySeasonUtil {
  updateSeasons(seasons: unknown[]): void;
  calculateAbnormalSeasons(seasons?: unknown[]): Set<unknown>;
  isCurrentSeason(season: number): boolean;
}

function loadLegacy() {
  // Legacy writes `currentSeasons`, `currentSeasonsMap`, `currentSeasonsIdMap`.
  const Session: Record<string, unknown> = {};
  const { SeasonUtil } = loadLegacyScripts(
    ["enum.js", "EnumUtil.js", "Util.js", "SeasonUtil.js"],
    ["SeasonUtil"],
    { Session },
  ) as { SeasonUtil: LegacySeasonUtil };
  return { Session, SeasonUtil };
}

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
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("adds meta and indexes seasons like legacy", () => {
    const { Session, SeasonUtil } = loadLegacy();
    SeasonUtil.updateSeasons(structuredClone(SEASONS));

    const index = indexSeasons(
      SEASONS.map((s) => withSeasonMeta(s, NOW, MONTH_FORMAT)),
    );

    expect(index.seasons).toEqual(Session["currentSeasons"]);
    expect(index.byRegion).toEqual(Session["currentSeasonsMap"]);
    expect(index.byId).toEqual(Session["currentSeasonsIdMap"]);
    expect(index.seasons[0]?.descriptiveName).toMatch(
      /^2033 season 4 \(55\) \(.+\)$/,
    );
  });

  it("finds abnormal and current seasons like legacy", () => {
    const { SeasonUtil } = loadLegacy();
    SeasonUtil.updateSeasons(structuredClone(SEASONS));
    const index = indexSeasons(
      SEASONS.map((s) => withSeasonMeta(s, NOW, MONTH_FORMAT)),
    );

    const abnormal = calculateAbnormalSeasons(
      Array.from(index.byId.values(), (v) => v[0]).filter((s) => s != null),
    );
    expect(abnormal).toEqual(SeasonUtil.calculateAbnormalSeasons());
    expect(abnormal).toEqual(new Set([52]));

    const max = maxSeasonId(index.byId);
    for (const id of [51, 54, 55])
      expect(id === max).toBe(SeasonUtil.isCurrentSeason(id));
  });
});
