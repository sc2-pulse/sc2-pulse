import { describe, expect, it } from "vitest";
import {
  migrateSettings,
  SETTINGS_VERSION,
  SETTINGS_VERSION_KEY,
} from "../../core/settings/migrations";
import { MemoryStorage } from "../../core/settings/storage";
import { LegacyStorage } from "./legacyStorage";
import { loadLegacyScripts } from "./loadLegacyScripts";

/** Loading SC2Restful.js runs its migration once. */
function legacyMigrate(items: Record<string, string>): Record<string, string> {
  const storage = new LegacyStorage(items);
  loadLegacyScripts(
    ["enum.js", "EnumUtil.js", "SortParameter.js", "SC2Restful.js"],
    [],
    {
      localStorage: storage,
      Session: { multiValueInputSeparator: "\t" },
      ElementUtil: { createImage: () => null },
    },
  );
  return storage.entries();
}

function portMigrate(items: Record<string, string>): Record<string, string> {
  const storage = new MemoryStorage(items);
  migrateSettings(storage);
  return storage.entries();
}

describe("settings migration", () => {
  it.each<Record<string, string>>([
    {},
    { [SETTINGS_VERSION_KEY]: SETTINGS_VERSION, "stats-match-up-type": "x" },
    {
      [SETTINGS_VERSION_KEY]: "7",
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
      "stats-match-up-league": "6,0",
      "stats-match-up-group-duration": "3",
      "mmr-y-axis": "mmr",
      "team-mmr-y-axis": "percent-league",
      "clan-search-sort-by": "active_members",
      "stream-sort-by": "RATING",
      "stream-sort-by-featured": "-viewers",
    },
    { "stats-match-up-group-duration": "abc", "stream-sort-by": "" },
    { "stats-match-up-group-duration": "2" },
  ])("migrates %j like legacy", (items) => {
    expect(portMigrate(items)).toEqual(legacyMigrate(items));
  });

  it("removes an unknown clan sort; legacy threw and stopped the page script", () => {
    const items = {
      "clan-search-sort-by": "UNKNOWN",
      "stream-sort-by": "RATING",
    };
    expect(() => legacyMigrate(items)).toThrow();
    expect(portMigrate(items)).toEqual({
      "stream-sort-by": "-rating",
      [SETTINGS_VERSION_KEY]: SETTINGS_VERSION,
    });
  });
});
