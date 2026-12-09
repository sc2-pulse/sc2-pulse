import { describe, expect, it } from "vitest";
import { loadLegacyScripts } from "./loadLegacyScripts";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import * as enums from "../../core/domain/enums";

// Every legacy enum.js declaration, all must be ported.
const ENUM_NAMES = [
  "REGION",
  "RACE",
  "LEAGUE",
  "LEAGUE_TIER",
  "TEAM_FORMAT",
  "TEAM_FORMAT_TYPE",
  "TEAM_TYPE",
  "PERIOD",
  "PAGE_TYPE",
  "AGE_DISTRIBUTION",
  "INTENSITY",
  "VIEW",
  "VIEW_DATA",
  "STATUS",
  "LOADING_STATUS",
  "THEME",
  "START_MODE",
  "LADDER_RACE_STATS_TYPE",
  "TIER_RANGE",
  "CLAN_CURSOR",
  "CHEATER_FLAG",
  "CLAN_MEMBER_EVENT_TYPE",
  "AUDIT_LOG_ACTION",
  "LADDER_STATS_GLOBAL_VIEW_MODE",
  "TEAM_HISTORY_STATIC_COLUMN",
  "TEAM_HISTORY_SOURCE",
  "TEAM_HISTORY_HISTORY_COLUMN",
  "TEAM_HISTORY_SUMMARY_COLUMN",
  "SOCIAL_MEDIA",
  "SORTING_ORDER",
  "NAVIGATION_DIRECTION",
] as const;
type EnumName = (typeof ENUM_NAMES)[number];

// Members with functions are compared separately below.
const DATA_ONLY_ENUM_NAMES = ENUM_NAMES.filter(
  (name) => name !== "CLAN_CURSOR" && name !== "CLAN_MEMBER_EVENT_TYPE",
);

interface LegacyClanCursor {
  readonly name: string;
  readonly getter: (stats: enums.ClanCursorStats) => number;
}
interface LegacyClanMemberEventType {
  readonly name: string;
  readonly description: string;
  readonly order: number;
  readonly createElement: () => unknown;
}

const legacy = loadLegacyScripts(["enum.js"], ENUM_NAMES, {
  CLAN_STATS_DEPTH_DAYS: SERVER_CONSTANTS.clanStatsDepthDays,
  ElementUtil: {
    createIcoFontElement: (icon: string, title: string, textClass: string) => ({
      icon,
      title,
      textClass,
    }),
  },
}) as Record<EnumName, Readonly<Record<string, unknown>>>;

function legacyValues<T>(name: EnumName): T[] {
  return Object.values(legacy[name]) as T[];
}

describe("enums", () => {
  it.each(ENUM_NAMES)("%s has legacy keys in legacy order", (name) => {
    expect(Object.keys(enums[name])).toEqual(Object.keys(legacy[name]));
  });

  it.each(DATA_ONLY_ENUM_NAMES)("%s equals legacy", (name) => {
    expect(enums[name]).toEqual(legacy[name]);
  });

  it("CLAN_CURSOR equals legacy", () => {
    const stats: enums.ClanCursorStats = {
      activeMembers: 12,
      avgRating: 4321,
      games: 9000,
      members: 40,
    };
    const legacyCursors = legacyValues<LegacyClanCursor>("CLAN_CURSOR");
    Object.values(enums.CLAN_CURSOR).forEach((cursor, i) => {
      const { getter: legacyGetter, ...legacyData } = legacyCursors[i] ?? {};
      const { getter, ...data } = cursor;
      expect(data).toEqual(legacyData);
      expect(getter(stats)).toBe(legacyGetter?.(stats));
    });
  });

  it("CLAN_MEMBER_EVENT_TYPE equals legacy", () => {
    const legacyTypes = legacyValues<LegacyClanMemberEventType>(
      "CLAN_MEMBER_EVENT_TYPE",
    );
    Object.values(enums.CLAN_MEMBER_EVENT_TYPE).forEach((type, i) => {
      const legacyType = legacyTypes[i];
      expect(type.name).toBe(legacyType?.name);
      expect(type.description).toBe(legacyType?.description);
      expect(type.order).toBe(legacyType?.order);
      expect(legacyType?.createElement()).toEqual({
        icon: type.icon,
        title: type.description,
        textClass: type.textClass,
      });
    });
  });
});
