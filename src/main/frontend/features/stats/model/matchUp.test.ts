import { describe, expect, it } from "vitest";
import { LEAGUE, LEAGUE_TIER, RACE } from "../../../core/domain/enums";
import type { LadderMapStatsFilm } from "../../../core/queries/stats";
import {
  crossTierValues,
  durationSeriesColor,
  matchUpDuration,
  matchUpSummary,
  mergeFilms,
  parseLeagueAndTiers,
  resolveFilms,
  winRateFov,
} from "./matchUp";
import { matchUpMatrix, matrixCellStyles, matrixHighlight } from "./matrix";
import { THEME } from "../../../core/domain/enums";

// TvZ and ZvT on two maps; film 3 has a frame of unknown duration.
const FILM: LadderMapStatsFilm = {
  maps: { "1": { id: 1, name: "Beta" }, "2": { id: 2, name: "Alpha" } },
  specs: {
    "10": { id: 10, race: "TERRAN", versusRace: "ZERG", frameDuration: "PT1M" },
    "11": { id: 11, race: "ZERG", versusRace: "TERRAN", frameDuration: "PT1M" },
  },
  films: {
    "1": film(1, 10, 1),
    "2": film(2, 11, 1),
    "3": film(3, 10, 2),
  },
  frames: [
    { mapStatsFilmId: 1, number: 0, wins: 6, games: 10 },
    { mapStatsFilmId: 1, number: 3, wins: 2, games: 10 },
    { mapStatsFilmId: 2, number: 0, wins: 4, games: 10 },
    { mapStatsFilmId: 3, number: 1, wins: 1, games: 2 },
    { mapStatsFilmId: 3, number: null, wins: 1, games: 2 },
  ],
};

function film(id: number, specId: number, mapId: number) {
  return {
    id,
    mapStatsFilmSpecId: specId,
    mapId,
    leagueTierId: 1,
    crossTier: false,
  };
}

describe("match-up film", () => {
  it("sums every map's frames into the summary, including unknown durations", () => {
    const summary = matchUpSummary(resolveFilms(FILM));

    expect(summary.map((s) => s.name)).toEqual(["TvZ", "ZvT"]);
    expect(summary[0]?.values).toEqual([
      { category: "Beta", value: { wins: 8, games: 20, winRate: 40 } },
      { category: "Alpha", value: { wins: 2, games: 4, winRate: 50 } },
    ]);
  });

  it("merges duration frames of all maps into groups", () => {
    const duration = matchUpDuration(resolveFilms(FILM), 3);

    expect(duration.labels).toEqual(
      Array.from({ length: 10 }, (_, i) => String(i * 3)),
    );
    expect(duration.series[0]?.games.slice(0, 3)).toEqual([12, 10, null]);
    expect(duration.series[0]?.winRate[0]).toBeCloseTo((7 / 12) * 100);
  });

  it("merges the films of every tier, if any has frames", () => {
    expect(mergeFilms([{ frames: [] }])).toBeNull();
    expect(mergeFilms([{ frames: [] }, FILM])?.frames).toHaveLength(5);
  });

  it("fits the win rate range to the data, ignoring gaps", () => {
    const series = matchUpDuration(resolveFilms(FILM), 3).series;

    expect(winRateFov(15, series)).toBe(15);
    // Largest deviation: TvZ 20% in minutes 3-5, plus the margin.
    expect(winRateFov(0, series)).toBe(32);
  });

  it("reads the league tier and cross-tier settings", () => {
    const tiers = parseLeagueAndTiers(["6,0", "5,0", "invalid"]);

    expect(tiers).toEqual([
      { league: LEAGUE.GRANDMASTER, tier: LEAGUE_TIER.FIRST },
      { league: LEAGUE.MASTER, tier: LEAGUE_TIER.FIRST },
    ]);
    expect(crossTierValues(tiers, true)).toEqual([false]);
    expect(crossTierValues(tiers.slice(0, 1), true)).toEqual([false, true]);
  });

  it("colors random's series by the opponent", () => {
    expect(
      durationSeriesColor({
        race: RACE.RANDOM,
        versusRace: RACE.PROTOSS,
        name: "RvP",
      }),
    ).toBe("new");
  });
});

describe("match-up matrix", () => {
  const matrix = matchUpMatrix(matchUpSummary(resolveFilms(FILM)));

  it("adds totals; the map totals are 50% by definition", () => {
    expect(matrix.categories).toEqual(["Total", "Alpha", "Beta"]);
    expect(matrix.series).toEqual(["Total", "TvZ", "ZvT"]);
    expect(matrix.cells[1]?.[0]).toEqual({
      wins: 10,
      games: 24,
      winRate: (10 / 24) * 100,
    });
    expect(matrix.cells[0]?.map((cell) => cell?.winRate)).toEqual([50, 50, 50]);
    expect(matrix.cells[0]?.[2]?.games).toBe(30);
  });

  it("highlights win rates up to the threshold", () => {
    const styles = matrixCellStyles(
      matrix,
      matrixHighlight("winRate", 5, false),
      THEME.LIGHT,
    );

    // TvZ on Beta: 40%, beyond the threshold: full intensity, negative.
    expect(styles[1]?.[2]).toEqual({
      backgroundColor: "rgba(220, 53, 69, 0.4)",
      color: "rgba(220, 53, 69)",
    });
    // The total cell is neutral.
    expect(styles[0]?.[0]?.color).toBe("rgba(128, 128, 128)");
  });

  it("highlights games relative to the most games without NaN", () => {
    const styles = matrixCellStyles(
      matrix,
      matrixHighlight("games", 5, true),
      THEME.DARK,
    );

    expect(styles.flat().map((s) => s?.backgroundColor ?? "")).not.toContain(
      expect.stringContaining("NaN"),
    );
  });
});
