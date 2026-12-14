import { describe, expect, it } from "vitest";
import { LEAGUE } from "../../../core/domain/enums";
import type { LadderTeam } from "../../../core/queries/teams";
import { summaryRows, tierProgress } from "./summary";

const CURRENT_TEAM: LadderTeam = {
  id: 1,
  legacyUid: "a",
  regionRank: 5,
  regionTeamCount: 1000,
  rating: 100,
  wins: 1,
  losses: 1,
  ties: 0,
  divisionId: 1,
  league: { type: 0, queueType: 201, teamType: 0 },
  legacyId: "1.1.1",
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
};

describe("summaryRows", () => {
  it("sorts by max MMR and takes the region rank of current teams", () => {
    const rows = summaryRows(
      [
        {
          staticData: { LEGACY_UID: "a" },
          summary: { RATING_MAX: 100, REGION_RANK_LAST: 50 },
        },
        {
          staticData: { LEGACY_UID: "b" },
          summary: { RATING_MAX: 200, REGION_RANK_LAST: 60 },
        },
      ],
      [CURRENT_TEAM],
    );
    expect(rows).toEqual([
      { legacyUid: "b", values: { RATING_MAX: 200, REGION_RANK_LAST: 60 } },
      {
        legacyUid: "a",
        values: {
          RATING_MAX: 100,
          REGION_RANK_LAST: 5,
          REGION_TEAM_COUNT_LAST: 1000,
        },
      },
    ]);
  });
});

describe("tierProgress", () => {
  it("has no progress without a rank", () => {
    expect(tierProgress(null, 1000)).toBeNull();
  });

  it("counts Grandmaster ranks down to 1", () => {
    expect(tierProgress(100, 10_000)).toMatchObject({
      current: { league: LEAGUE.GRANDMASTER, tierType: 0 },
      next: { league: LEAGUE.GRANDMASTER, tierType: 0 },
      min: 200,
      max: 1,
      value: 100,
    });
  });

  it("leads from Master 1 to the Grandmaster top%", () => {
    expect(tierProgress(300, 100_000)).toMatchObject({
      current: { league: LEAGUE.MASTER, tierType: 0 },
      next: { league: LEAGUE.GRANDMASTER, tierType: 0 },
      min: 1.333,
      max: 0.2,
      value: 0.3,
    });
  });

  it("leads to the next tier by top%", () => {
    const progress = tierProgress(3000, 10_000);
    expect(progress).toMatchObject({
      current: { league: LEAGUE.PLATINUM, tierType: 0 },
      next: { league: LEAGUE.DIAMOND, tierType: 2 },
      min: 34.666,
      max: 27,
      value: 30,
    });
    expect(progress?.percent).toBeCloseTo((4.666 / 7.666) * 100);
  });
});
