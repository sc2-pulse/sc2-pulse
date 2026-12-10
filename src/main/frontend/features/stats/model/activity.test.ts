import { describe, expect, it } from "vitest";
import { LADDER_RACE_STATS_TYPE } from "../../../core/domain/enums";
import type { QueueStats } from "../../../core/queries/stats";
import {
  ladderStatsTables,
  leagueDistribution,
  queueStatsTables,
  raceDistribution,
} from "./activity";
import type { StatsSeasons } from "./seasons";

const SEASONS: StatsSeasons = {
  name: (id) => `s${String(id)}`,
  daysProgress: (id) => (id === 2 ? 10 : 100),
  isCurrent: (id) => id === 3,
  isAbnormal: (id) => id === 2,
};
const KEEP_ALL = { removeCurrent: false, removeAbnormal: false };

function queueStats(
  season: number,
  playerBase: number,
  playerCount: number,
): QueueStats {
  return {
    season,
    playerBase,
    playerCount,
    queueType: 201,
    teamType: 0,
    lowActivityPlayerCount: 1,
    mediumActivityPlayerCount: 2,
    highActivityPlayerCount: 3,
  };
}

describe("queueStatsTables", () => {
  it("splits players into new and old by the growth of the player base", () => {
    const tables = queueStatsTables(
      [queueStats(1, 100, 100), queueStats(2, 150, 80)],
      SEASONS,
      KEEP_ALL,
    );

    expect(tables.playerCount.total).toEqual({
      headers: ["global", "old", "new"],
      rowHeaders: ["s1", "s2"],
      values: [
        [100, 80],
        [0, 30],
        [100, 50],
      ],
    });
    expect(tables.playerCount.daily.values).toEqual([
      [1, 8],
      [0, 3],
      [1, 5],
    ]);
    expect(tables.activityTier.total.headers).toEqual([
      "low",
      "medium",
      "high",
    ]);
  });

  it("keeps the rows of filtered seasons as gaps", () => {
    const tables = queueStatsTables(
      [queueStats(1, 10, 10), queueStats(2, 20, 20), queueStats(3, 30, 30)],
      SEASONS,
      { removeCurrent: true, removeAbnormal: true },
    );

    expect(tables.playerCount.total.rowHeaders).toEqual(["s1", "s2", "s3"]);
    expect(tables.playerCount.total.values[0]).toEqual([10, null, null]);
  });
});

describe("ladderStatsTables", () => {
  it("counts matches instead of participants", () => {
    const tables = ladderStatsTables(
      { "1": { regionGamesPlayed: { US: 10, EU: 31 } } },
      SEASONS,
      KEEP_ALL,
      2,
    );

    expect(tables.gamesPlayed.total.values).toEqual([[21]]);
    expect(tables.teamCount.total.values).toEqual([[0]]);
  });
});

describe("distributions", () => {
  it("are whole percentages named and ordered like the enums", () => {
    const stats = {
      "1": {
        raceTeamCount: { ZERG: 1, TERRAN: 3 },
        leagueGamesPlayed: { "6": 1, "0": 2 },
      },
    };

    expect(
      raceDistribution(stats, SEASONS, LADDER_RACE_STATS_TYPE.TEAM_COUNT),
    ).toEqual({
      headers: ["terran", "zerg"],
      rowHeaders: ["s1"],
      values: [[75], [25]],
    });
    expect(
      leagueDistribution(stats, SEASONS, "leagueGamesPlayed").headers,
    ).toEqual(["bronze", "grandmaster"]);
  });
});
