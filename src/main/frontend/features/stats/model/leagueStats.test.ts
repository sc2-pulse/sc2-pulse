import { describe, expect, it } from "vitest";
import {
  LADDER_RACE_STATS_TYPE,
  TEAM_FORMAT,
} from "../../../core/domain/enums";
import type { LadderLeagueStats } from "../../../core/queries/stats";
import {
  currentSeasonLabel,
  leagueRegionTable,
  raceLeagueTables,
  raceStatsAvailable,
} from "./leagueStats";

function stats(
  region: LadderLeagueStats["season"]["region"],
  league: LadderLeagueStats["league"]["type"],
  teams: { terran?: number; zerg?: number },
): LadderLeagueStats {
  return {
    season: {
      region,
      pulseSeasonId: 7,
      battlenetId: 1,
      year: 2020,
      number: 1,
      start: "2020-01-01",
      end: "2020-02-01",
    },
    league: { type: league, queueType: 201, teamType: 0 },
    leagueStats: {
      leagueId: 1,
      teamCount: (teams.terran ?? 0) + (teams.zerg ?? 0),
      terranTeamCount: teams.terran ?? null,
      zergTeamCount: teams.zerg ?? null,
    },
  };
}

const STATS = [
  stats("US", 0, { terran: 3, zerg: 1 }),
  stats("US", 5, { terran: 1, zerg: 1 }),
  stats("EU", 0, { terran: 1 }),
];
const TEAMS = LADDER_RACE_STATS_TYPE.TEAM_COUNT;

describe("raceLeagueTables", () => {
  it("is the race share of each league", () => {
    const tables = raceLeagueTables(STATS, TEAMS, false, false);

    expect(tables.global).toEqual({
      headers: ["terran", "zerg"],
      rowHeaders: ["bronze", "master"],
      values: [
        [80, 50],
        [20, 50],
      ],
    });
    expect(tables.regions.get("eu")?.values).toEqual([[100]]);
  });

  it("normalizes by race totals and shows the deviation from an even share", () => {
    const tables = raceLeagueTables(STATS, TEAMS, true, true);

    // US bronze: 3/4 of terran's teams, 1/2 of zerg's.
    const us = tables.regions.get("us");
    expect(us?.headers).toEqual(["terran", "protoss", "zerg", "random"]);
    expect(us?.values[0]?.[0]).toBeCloseTo((0.75 / 1.25) * 100 - 25);
    expect(us?.values[2]?.[0]).toBeCloseTo((0.5 / 1.25) * 100 - 25);
    // Races without teams were NaN cells in legacy: gaps.
    expect(tables.regions.get("eu")?.values).toEqual([
      [75],
      [null],
      [null],
      [null],
    ]);
  });
});

describe("leagueRegionTable", () => {
  it("is each region's team share by league", () => {
    expect(leagueRegionTable(STATS)).toEqual({
      headers: ["bronze", "master"],
      rowHeaders: ["us", "eu"],
      values: [
        [(4 / 6) * 100, 100],
        [(2 / 6) * 100, null],
      ],
    });
    expect(currentSeasonLabel(STATS)).toBe("s7");
  });
});

it("race team counts are only available in 1v1", () => {
  expect(raceStatsAvailable(TEAMS, TEAM_FORMAT._2V2)).toBe(false);
  expect(
    raceStatsAvailable(LADDER_RACE_STATS_TYPE.GAMES_PLAYED, TEAM_FORMAT._2V2),
  ).toBe(true);
});
