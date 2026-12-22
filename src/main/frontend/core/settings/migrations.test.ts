import { describe, expect, it } from "vitest";
import {
  migrateSettings,
  SETTINGS_VERSION,
  SETTINGS_VERSION_KEY,
} from "./migrations";
import { MemoryStorage } from "./storage";

function migrate(items: Record<string, string>): Record<string, string> {
  const storage = new MemoryStorage(items);
  migrateSettings(storage);
  return storage.entries();
}

describe("settings migration", () => {
  it.each<[Record<string, string>, Record<string, string>]>([
    [{}, { "s-local-storage-version": "8" }],
    [
      {
        "s-local-storage-version": "7",
        "stats-match-up-type": "x",
        "stats-match-up-map": "y",
        "stats-match-up-league": "5,0",
        "stats-match-up-group-duration": "1",
        "mmr-y-axis": "percent-global",
        "team-mmr-y-axis": "win-rate-season",
        "clan-search-sort-by": "AVG_RATING",
        "stream-sort-by": "VIEWERS",
        "stream-sort-by-featured": "TOP_PERCENT_REGION",
        "unrelated-key": "kept",
      },
      {
        "s-local-storage-version": "8",
        "stats-match-up-league": "6,0\t5,0",
        "stats-match-up-group-duration": "2",
        "mmr-y-axis": "mmr",
        "team-mmr-y-axis": "mmr",
        "clan-search-sort-by": "avgRating",
        "stream-sort-by": "-viewers",
        "stream-sort-by-featured": "-topPercentRegion",
        "unrelated-key": "kept",
      },
    ],
    [
      {
        "stats-match-up-league": "6,0",
        "stats-match-up-group-duration": "3",
        "mmr-y-axis": "mmr",
        "team-mmr-y-axis": "percent-league",
        "clan-search-sort-by": "active_members",
        "stream-sort-by": "RATING",
        "stream-sort-by-featured": "-viewers",
      },
      {
        "stats-match-up-league": "6,0",
        "stats-match-up-group-duration": "3",
        "mmr-y-axis": "mmr",
        "team-mmr-y-axis": "mmr",
        "clan-search-sort-by": "activeMembers",
        "stream-sort-by": "-rating",
        "stream-sort-by-featured": "-viewers",
        "s-local-storage-version": "8",
      },
    ],
    [
      { "stats-match-up-group-duration": "abc", "stream-sort-by": "" },
      {
        "stats-match-up-group-duration": "abc",
        "stream-sort-by": "",
        "s-local-storage-version": "8",
      },
    ],
    [
      { "stats-match-up-group-duration": "2" },
      { "stats-match-up-group-duration": "3", "s-local-storage-version": "8" },
    ],
  ])("migrates %j", (items, expected) => {
    expect(migrate(items)).toEqual(expected);
  });

  it("keeps settings of the current version", () => {
    const items = {
      [SETTINGS_VERSION_KEY]: SETTINGS_VERSION,
      "stats-match-up-type": "x",
    };
    expect(migrate(items)).toEqual(items);
  });

  it("removes an unknown clan sort", () => {
    expect(
      migrate({ "clan-search-sort-by": "UNKNOWN", "stream-sort-by": "RATING" }),
    ).toEqual({
      "stream-sort-by": "-rating",
      [SETTINGS_VERSION_KEY]: SETTINGS_VERSION,
    });
  });
});
