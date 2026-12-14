import { describe, expect, it } from "vitest";
import type { TeamHistory } from "../../../core/queries/teamHistories";
import {
  filterHistories,
  leaguePoints,
  mmrChartData,
  requiredHistoryColumns,
  toTeamHistoryData,
  type HistoryFilters,
} from "./history";

function history(
  legacyUid: string,
  columns: TeamHistory["history"],
): TeamHistory {
  return { staticData: { LEGACY_UID: legacyUid }, history: columns };
}

const FILTERS: HistoryFilters = {
  yAxis: "mmr",
  endOfSeason: false,
  showLeagues: false,
  bestRaceOnly: false,
};

describe("requiredHistoryColumns", () => {
  it.each<[Partial<HistoryFilters>, string[]]>([
    [{}, ["TIMESTAMP", "RATING"]],
    [
      { yAxis: "percent-region" },
      ["TIMESTAMP", "REGION_RANK", "REGION_TEAM_COUNT"],
    ],
    [
      { showLeagues: true, endOfSeason: true },
      ["TIMESTAMP", "RATING", "LEAGUE_TYPE", "SEASON"],
    ],
  ])("%j needs %j", (filters, columns) => {
    expect(
      requiredHistoryColumns({ ...FILTERS, ...filters }).map((c) => c.fullName),
    ).toEqual(columns);
  });
});

describe("filterHistories", () => {
  const [terran, zerg] = toTeamHistoryData([
    history("201-0-2-1.1.1", {
      TIMESTAMP: [1, 2, 3, 4],
      RATING: [100, 200, 150, 120],
      SEASON: [1, 1, 2, 2],
      REGION_RANK: [10, 5, 8, null],
      REGION_TEAM_COUNT: [100, 100, 100, 100],
    }),
    history("201-0-2-1.1.3", {
      TIMESTAMP: [1, 2, 3, 4],
      RATING: [300, 100, 100, 100],
      SEASON: [1, 1, 2, 2],
      REGION_RANK: [20, 20, 20, 20],
      REGION_TEAM_COUNT: [100, 100, 100, 100],
    }),
  ]);
  if (terran === undefined || zerg === undefined) throw new Error("No data");

  it("keeps the last point of every season", () => {
    const [filtered] = filterHistories([terran], {
      ...FILTERS,
      endOfSeason: true,
    });
    expect(filtered?.columns.TIMESTAMP).toEqual([2, 4]);
    expect(filtered?.columns.RATING).toEqual([200, 120]);
    expect(filtered?.length).toBe(2);
  });

  it.each<[HistoryFilters["yAxis"], string]>([
    ["mmr", "201-0-2-1.1.3"],
    // The lowest top%, null ranks ignored.
    ["percent-region", "201-0-2-1.1.1"],
  ])("keeps the best race by %s", (yAxis, legacyUid) => {
    const filtered = filterHistories([terran, zerg], {
      ...FILTERS,
      yAxis,
      bestRaceOnly: true,
    });
    expect(filtered.map((h) => h.legacyUid)).toEqual([legacyUid]);
  });
});

describe("mmrChartData", () => {
  const histories = toTeamHistoryData([
    history("a", { TIMESTAMP: [30, 10], RATING: [3, 1], LEAGUE_TYPE: [2, 1] }),
    history("b", { TIMESTAMP: [20, 30], RATING: [5, 6], LEAGUE_TYPE: [3, 3] }),
  ]);
  const names = new Map([
    ["a", "Alpha"],
    ["b", "Zulu"],
  ]);
  const data = mmrChartData(histories, {
    yAxis: "mmr",
    teamName: (uid) => names.get(uid) ?? uid,
    rowHeader: (timestamp) => timestamp * 1000,
  });

  it("orders rows by time and headers by first letter, descending", () => {
    expect(data.table).toEqual({
      headers: ["Zulu", "Alpha"],
      rowHeaders: [10_000, 20_000, 30_000],
      values: [
        [null, 5, 6],
        [1, null, 3],
      ],
    });
  });

  it("marks the first point of every league", () => {
    expect(leaguePoints(data)).toEqual([
      { name: "league-Zulu-0", dataset: 0, leagueType: 3, x: 20_000, y: 5 },
      { name: "league-Alpha-1", dataset: 1, leagueType: 1, x: 10_000, y: 1 },
      { name: "league-Alpha-0", dataset: 1, leagueType: 2, x: 30_000, y: 3 },
    ]);
  });
});
