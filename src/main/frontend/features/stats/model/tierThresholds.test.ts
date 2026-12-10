import { expect, it } from "vitest";
import { LEAGUE } from "../../../core/domain/enums";
import { tierTable } from "./tierThresholds";

it("lists the tiers of every league from the highest, by region", () => {
  const table = tierTable({
    US: { "6": { "0": [0, 0] }, "0": { "0": [1, 2], "1": [0, 0] } },
    EU: { "0": { "2": [3, 4] } },
  });

  expect(table.regions).toEqual(["us", "eu"]);
  expect(table.rows.map((row) => [row.league, row.tier, ...row.cells])).toEqual(
    [
      [LEAGUE.GRANDMASTER, 0, "Top 200", "Top 200"],
      [LEAGUE.BRONZE, 0, "1-2", ""],
      [LEAGUE.BRONZE, 1, "", ""],
      [LEAGUE.BRONZE, 2, "", "3-4"],
    ],
  );
});

it("is empty without thresholds", () => {
  expect(tierTable({})).toEqual({ regions: [], rows: [] });
});
