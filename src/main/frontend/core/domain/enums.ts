// Port of legacy static/script/enum.js. Names, codes and order must match the
// backend enums and the legacy values (differential test:
// test/legacy/enums.test.ts).

import { SERVER_CONSTANTS } from "../config/serverConstants";

export type EnumValue<E> = E[keyof E];

function readonlySet<T>(values: readonly T[]): ReadonlySet<T> {
  return new Set(values);
}

export const REGION = Object.freeze({
  US: { code: 1, name: "us", fullName: "US", order: 1 },
  EU: { code: 2, name: "eu", fullName: "EU", order: 2 },
  KR: { code: 3, name: "kr", fullName: "KR", order: 3 },
  CN: { code: 5, name: "cn", fullName: "CN", order: 4 },
} as const);
export type Region = EnumValue<typeof REGION>;

export const RACE = Object.freeze({
  TERRAN: { code: 1, name: "terran", fullName: "TERRAN", order: 1 },
  PROTOSS: { code: 2, name: "protoss", fullName: "PROTOSS", order: 2 },
  ZERG: { code: 3, name: "zerg", fullName: "ZERG", order: 3 },
  RANDOM: { code: 4, name: "random", fullName: "RANDOM", order: 4 },
} as const);
export type Race = EnumValue<typeof RACE>;

export const LEAGUE = Object.freeze({
  BRONZE: {
    code: 0,
    name: "bronze",
    shortName: "bro",
    fullName: "BRONZE",
    order: 1,
  },
  SILVER: {
    code: 1,
    name: "silver",
    shortName: "sil",
    fullName: "SILVER",
    order: 2,
  },
  GOLD: { code: 2, name: "gold", shortName: "gol", fullName: "GOLD", order: 3 },
  PLATINUM: {
    code: 3,
    name: "platinum",
    shortName: "pla",
    fullName: "PLATINUM",
    order: 4,
  },
  DIAMOND: {
    code: 4,
    name: "diamond",
    shortName: "dia",
    fullName: "DIAMOND",
    order: 5,
  },
  MASTER: {
    code: 5,
    name: "master",
    shortName: "mas",
    fullName: "MASTER",
    order: 6,
  },
  GRANDMASTER: {
    code: 6,
    name: "grandmaster",
    shortName: "gra",
    fullName: "GRANDMASTER",
    order: 7,
  },
} as const);
export type League = EnumValue<typeof LEAGUE>;

export const LEAGUE_TIER = Object.freeze({
  FIRST: { code: 0, name: "1", fullName: "FIRST", order: 1 },
  SECOND: { code: 1, name: "2", fullName: "SECOND", order: 2 },
  THIRD: { code: 2, name: "3", fullName: "THIRD", order: 3 },
} as const);
export type LeagueTier = EnumValue<typeof LEAGUE_TIER>;

export const TEAM_FORMAT = Object.freeze({
  _1V1: {
    code: 201,
    name: "1V1",
    fullName: "LOTV_1V1",
    formatName: "_1V1",
    memberCount: 1,
    order: 1,
  },
  _2V2: {
    code: 202,
    name: "2V2",
    fullName: "LOTV_2V2",
    formatName: "_2V2",
    memberCount: 2,
    order: 2,
  },
  _3V3: {
    code: 203,
    name: "3V3",
    fullName: "LOTV_3V3",
    formatName: "_3V3",
    memberCount: 3,
    order: 3,
  },
  _4V4: {
    code: 204,
    name: "4V4",
    fullName: "LOTV_4V4",
    formatName: "_4V4",
    memberCount: 4,
    order: 4,
  },
  ARCHON: {
    code: 206,
    name: "Archon",
    fullName: "LOTV_ARCHON",
    formatName: "ARCHON",
    memberCount: 2,
    order: 5,
  },
} as const);
export type TeamFormat = EnumValue<typeof TEAM_FORMAT>;

export const TEAM_FORMAT_TYPE = Object.freeze({
  _1V1: {
    name: "1V1",
    fullName: "_1V1",
    teamFormats: [TEAM_FORMAT._1V1] as readonly TeamFormat[],
    order: 1,
  },
  TEAM: {
    name: "Team",
    fullName: "TEAM",
    teamFormats: Object.values(TEAM_FORMAT).filter((f) => f.memberCount > 1),
    order: 2,
  },
} as const);
export type TeamFormatType = EnumValue<typeof TEAM_FORMAT_TYPE>;

export const TEAM_TYPE = Object.freeze({
  ARRANGED: {
    code: 0,
    name: "Arranged",
    fullName: "ARRANGED",
    secondaryName: "Team",
    order: 1,
  },
  RANDOM: {
    code: 1,
    name: "Random",
    fullName: "RANDOM",
    secondaryName: "Solo",
    order: 2,
  },
} as const);
export type TeamType = EnumValue<typeof TEAM_TYPE>;

export const PERIOD = Object.freeze({
  DAY: { name: "day", timeUnit: "hour", order: 1 },
  WEEK: { name: "week", timeUnit: "day", order: 2 },
  MONTH: { name: "month", timeUnit: "day", order: 3 },
} as const);
export type Period = EnumValue<typeof PERIOD>;

/** Identity markers, compared by reference. */
export const PAGE_TYPE: Readonly<Record<"FIRST" | "LAST" | "GENERAL", object>> =
  Object.freeze({ FIRST: {}, LAST: {}, GENERAL: {} });
export type PageType = EnumValue<typeof PAGE_TYPE>;

export const AGE_DISTRIBUTION = Object.freeze({
  GLOBAL: { name: "global", order: 1 },
  OLD: { name: "old", order: 2 },
  NEW: { name: "new", order: 3 },
} as const);
export type AgeDistribution = EnumValue<typeof AGE_DISTRIBUTION>;

export const INTENSITY = Object.freeze({
  LOW: { name: "low", order: 1 },
  MEDIUM: { name: "medium", order: 2 },
  HIGH: { name: "high", order: 3 },
} as const);
export type Intensity = EnumValue<typeof INTENSITY>;

export const VIEW = Object.freeze({
  GLOBAL: { name: "global", order: 1 },
  LADDER: { name: "ladder", order: 2 },
  FOLLOWING_LADDER: { name: "following-ladder", order: 3 },
  CHARACTER: { name: "character", order: 4 },
  CHARACTER_SEARCH: { name: "character-search", order: 5 },
  PERSONAL_CHARACTERS: { name: "personal-characters", order: 6 },
  ONLINE: { name: "online", order: 7 },
  TEAM_BUFFER: { name: "team-buffer", order: 8 },
  TEAM_MMR: { name: "team-mmr", order: 9 },
  CHARACTER_REPORTS: { name: "all-character-reports", order: 10 },
  FOLLOWING_CHARACTERS: { name: "following-characters", order: 11 },
  CLAN_SEARCH: { name: "clan-search", order: 12 },
  CLAN_BUFFER: { name: "clan-buffer", order: 13 },
  VERSUS: { name: "versus", order: 14 },
  VOD_SEARCH: { name: "vod-search", order: 15 },
  GROUP: { name: "group", order: 16 },
  STREAM_SEARCH: { name: "stream-search", order: 17 },
  TEAM_SEARCH: { name: "team-search", order: 18 },
} as const);
export type View = EnumValue<typeof VIEW>;

export const VIEW_DATA = Object.freeze({
  SEARCH: { name: "search", order: 1 },
  LADDER_STATS: { name: "ladder-stats", order: 2 },
  QUEUE_STATS: { name: "queue-stats", order: 3 },
  LEAGUE_BOUNDS: { name: "league-bounds", order: 4 },
  BUNDLE: { name: "bundle", order: 5 },
  CHARACTER_STATS: { name: "character-stats", order: 6 },
  VAR: { name: "var", order: 7 },
  TEAMS: { name: "teams", order: 8 },
} as const);
export type ViewData = EnumValue<typeof VIEW_DATA>;

export const STATUS = Object.freeze({
  BEGIN: { name: "begin", order: 1 },
  SUCCESS: { name: "success", order: 2 },
  ERROR: { name: "error", order: 3 },
} as const);
export type Status = EnumValue<typeof STATUS>;

export const LOADING_STATUS = Object.freeze({
  NONE: { name: "none", className: "loading-none", order: 1 },
  IN_PROGRESS: {
    name: "in-progress",
    className: "loading-in-progress",
    order: 2,
  },
  COMPLETE: { name: "complete", className: "loading-complete", order: 3 },
  ERROR: { name: "error", className: "loading-error", order: 4 },
} as const);
export type LoadingStatus = EnumValue<typeof LOADING_STATUS>;

export const THEME = Object.freeze({
  LIGHT: { name: "light", order: 1 },
  DARK: { name: "dark", order: 2 },
} as const);
export type Theme = EnumValue<typeof THEME>;

export const START_MODE = Object.freeze({
  FULL: { name: "full", order: 1 },
  MINIMAL: { name: "minimal", order: 2 },
  ESSENTIAL: { name: "essential", order: 3 },
  BARE: { name: "bare", order: 4 },
} as const);
export type StartMode = EnumValue<typeof START_MODE>;

export const LADDER_RACE_STATS_TYPE = Object.freeze({
  GAMES_PLAYED: {
    name: "games-played",
    description: "Games played by race",
    parameterSuffix: "GamesPlayed",
    order: 1,
  },
  TEAM_COUNT: {
    name: "team-count",
    description: "Team count by race",
    parameterSuffix: "TeamCount",
    order: 2,
  },
} as const);
export type LadderRaceStatsType = EnumValue<typeof LADDER_RACE_STATS_TYPE>;

/** Ladder tiers by the bottom threshold of the top percentage of teams. */
export const TIER_RANGE = Object.freeze({
  1: { bottomThreshold: 1.333, league: LEAGUE.MASTER, tierType: 0, order: 1 },
  2: { bottomThreshold: 2.666, league: LEAGUE.MASTER, tierType: 1, order: 2 },
  3: { bottomThreshold: 4, league: LEAGUE.MASTER, tierType: 2, order: 3 },
  4: { bottomThreshold: 11.666, league: LEAGUE.DIAMOND, tierType: 0, order: 4 },
  5: { bottomThreshold: 19.333, league: LEAGUE.DIAMOND, tierType: 1, order: 5 },
  6: { bottomThreshold: 27, league: LEAGUE.DIAMOND, tierType: 2, order: 6 },
  7: {
    bottomThreshold: 34.666,
    league: LEAGUE.PLATINUM,
    tierType: 0,
    order: 7,
  },
  8: {
    bottomThreshold: 42.333,
    league: LEAGUE.PLATINUM,
    tierType: 1,
    order: 8,
  },
  9: { bottomThreshold: 50, league: LEAGUE.PLATINUM, tierType: 2, order: 9 },
  10: { bottomThreshold: 57.666, league: LEAGUE.GOLD, tierType: 0, order: 10 },
  11: { bottomThreshold: 65.333, league: LEAGUE.GOLD, tierType: 1, order: 11 },
  12: { bottomThreshold: 73, league: LEAGUE.GOLD, tierType: 2, order: 12 },
  13: {
    bottomThreshold: 80.666,
    league: LEAGUE.SILVER,
    tierType: 0,
    order: 13,
  },
  14: {
    bottomThreshold: 88.333,
    league: LEAGUE.SILVER,
    tierType: 1,
    order: 14,
  },
  15: { bottomThreshold: 96, league: LEAGUE.SILVER, tierType: 2, order: 15 },
  16: {
    bottomThreshold: 97.333,
    league: LEAGUE.BRONZE,
    tierType: 0,
    order: 16,
  },
  17: {
    bottomThreshold: 98.666,
    league: LEAGUE.BRONZE,
    tierType: 1,
    order: 17,
  },
  18: { bottomThreshold: 100, league: LEAGUE.BRONZE, tierType: 2, order: 18 },
} as const);
export type TierRange = EnumValue<typeof TIER_RANGE>;

/** Clan stats used by {@link CLAN_CURSOR} getters. */
export interface ClanCursorStats {
  readonly activeMembers: number;
  readonly avgRating: number;
  readonly games: number;
  readonly members: number;
}

export const CLAN_CURSOR = Object.freeze({
  ACTIVE_MEMBERS: {
    name: "active-members",
    fullName: "ACTIVE_MEMBERS",
    field: "activeMembers",
    getter: (c: ClanCursorStats) => c.activeMembers,
    minParamName: "minActiveMembers",
    maxParamName: "maxActiveMembers",
    order: 1,
  },
  AVG_RATING: {
    name: "average-rating",
    fullName: "AVG_RATING",
    field: "avgRating",
    getter: (c: ClanCursorStats) => c.avgRating,
    minParamName: "minAverageRating",
    maxParamName: "maxAverageRating",
    order: 2,
  },
  GAMES_PER_ACTIVE_MEMBER_PER_DAY: {
    name: "games-per-active-member-per-day",
    fullName: "GAMES_PER_ACTIVE_MEMBER_PER_DAY",
    field: "gamesPerActiveMemberPerDay",
    getter: (c: ClanCursorStats) =>
      c.games / c.activeMembers / SERVER_CONSTANTS.clanStatsDepthDays,
    minParamName: "minGamesPerActiveMemberPerDay",
    maxParamName: "maxGamesPerActiveMemberPerDay",
    order: 3,
  },
  MEMBERS: {
    name: "members",
    fullName: "MEMBERS",
    field: "members",
    getter: (c: ClanCursorStats) => c.members,
    minParamName: "minMembers",
    maxParamName: "maxMembers",
    order: 4,
  },
} as const);
export type ClanCursor = EnumValue<typeof CLAN_CURSOR>;

export const CHEATER_FLAG = Object.freeze({
  REPORTED: {
    name: "reported",
    description:
      "This player has been reported, but report has not yet been confirmed by the moderators",
    cssClass: "info",
    order: 1,
  },
  SUSPICIOUS: {
    name: "suspicious",
    description:
      "This player or one of their linked characters has a confirmed evidence of suspicious activity.",
    cssClass: "warning",
    order: 2,
  },
  CHEATER: {
    name: "cheater",
    description:
      "This player or one of their linked characters has a confirmed evidence of cheating.",
    cssClass: "danger",
    order: 3,
  },
} as const);
export type CheaterFlag = EnumValue<typeof CHEATER_FLAG>;

/**
 * Legacy `createElement` is UI; the icon and its text class are kept as data
 * so `ui/` can render the same icon.
 */
export const CLAN_MEMBER_EVENT_TYPE = Object.freeze({
  JOIN: {
    name: "join",
    description: "Joined",
    icon: "arrow-right",
    textClass: "text-success",
    order: 1,
  },
  LEAVE: {
    name: "leave",
    description: "Left",
    icon: "arrow-left",
    textClass: "text-danger",
    order: 2,
  },
} as const);
export type ClanMemberEventType = EnumValue<typeof CLAN_MEMBER_EVENT_TYPE>;

export const AUDIT_LOG_ACTION = Object.freeze({
  INSERT: { name: "I", fullName: "INSERT", order: 1 },
  UPDATE: { name: "U", fullName: "UPDATE", order: 2 },
  DELETE: { name: "D", fullName: "DELETE", order: 3 },
  TRUNCATE: { name: "T", fullName: "TRUNCATE", order: 4 },
} as const);
export type AuditLogAction = EnumValue<typeof AUDIT_LOG_ACTION>;

export const LADDER_STATS_GLOBAL_VIEW_MODE = Object.freeze({
  MIXED: {
    code: 1,
    name: "mixed",
    fullName: "MIXED",
    sectionIds: readonlySet([
      "games-played-day",
      "team-count-global",
      "player-count-global",
      "player-count-daily-activity-tier",
    ]),
    order: 1,
  },
  NORMALIZED: {
    code: 2,
    name: "normalized",
    fullName: "NORMALIZED",
    sectionIds: readonlySet([
      "games-played-day",
      "team-count-day",
      "player-count-day",
      "player-count-daily-activity-tier-day",
    ]),
    order: 2,
  },
  RAW: {
    code: 3,
    name: "raw",
    fullName: "RAW",
    sectionIds: readonlySet([
      "games-played-global",
      "team-count-global",
      "player-count-global",
      "player-count-daily-activity-tier",
    ]),
    order: 3,
  },
  MAX: {
    code: 4,
    name: "all",
    fullName: "MAX",
    sectionIds: readonlySet([
      "games-played-global",
      "team-count-global",
      "player-count-global",
      "player-count-daily-activity-tier",
      "games-played-day",
      "team-count-day",
      "player-count-day",
      "player-count-daily-activity-tier-day",
    ]),
    order: 4,
  },
} as const);
export type LadderStatsGlobalViewMode = EnumValue<
  typeof LADDER_STATS_GLOBAL_VIEW_MODE
>;

export const TEAM_HISTORY_STATIC_COLUMN = Object.freeze({
  LEGACY_UID: { code: 1, name: "legacy-uid", fullName: "LEGACY_UID", order: 1 },
} as const);
export type TeamHistoryStaticColumn = EnumValue<
  typeof TEAM_HISTORY_STATIC_COLUMN
>;

export const TEAM_HISTORY_SOURCE = Object.freeze({
  SYSTEM: Object.freeze({
    code: 0,
    name: "system",
    fullName: "SYSTEM",
    order: 1,
  } as const),
  USER: Object.freeze({
    code: 1,
    name: "user",
    fullName: "USER",
    order: 2,
  } as const),
} as const);
export type TeamHistorySource = EnumValue<typeof TEAM_HISTORY_SOURCE>;

export const TEAM_HISTORY_HISTORY_COLUMN = Object.freeze({
  TIMESTAMP: { code: 1, name: "timestamp", fullName: "TIMESTAMP", order: 1 },
  RATING: { code: 2, name: "rating", fullName: "RATING", order: 2 },
  GAMES: { code: 3, name: "games", fullName: "GAMES", order: 3 },
  WINS: { code: 4, name: "wins", fullName: "WINS", order: 4 },
  LEAGUE_TYPE: { code: 5, name: "league", fullName: "LEAGUE_TYPE", order: 5 },
  TIER_TYPE: { code: 6, name: "tier", fullName: "TIER_TYPE", order: 6 },
  DIVISION_BATTLENET_ID: {
    code: 7,
    name: "division-battlenet-id",
    fullName: "DIVISION_BATTLENET_ID",
    order: 7,
  },
  GLOBAL_RANK: {
    code: 8,
    name: "global-rank",
    fullName: "GLOBAL_RANK",
    order: 8,
  },
  REGION_RANK: {
    code: 9,
    name: "region-rank",
    fullName: "REGION_RANK",
    order: 9,
  },
  LEAGUE_RANK: {
    code: 10,
    name: "league-rank",
    fullName: "LEAGUE_RANK",
    order: 10,
  },
  GLOBAL_TEAM_COUNT: {
    code: 11,
    name: "global-team-count",
    fullName: "GLOBAL_TEAM_COUNT",
    order: 11,
  },
  REGION_TEAM_COUNT: {
    code: 12,
    name: "region-team-count",
    fullName: "REGION_TEAM_COUNT",
    order: 12,
  },
  LEAGUE_TEAM_COUNT: {
    code: 13,
    name: "league-team-count",
    fullName: "LEAGUE_TEAM_COUNT",
    order: 13,
  },
  SEASON: { code: 14, name: "season", fullName: "SEASON", order: 14 },
  GAMES_DELTA: Object.freeze({
    code: 15,
    name: "games-delta",
    fullName: "GAMES_DELTA",
    order: 15,
  } as const),
  SOURCE: Object.freeze({
    code: 16,
    name: "source",
    fullName: "SOURCE",
    order: 16,
  } as const),
} as const);
export type TeamHistoryHistoryColumn = EnumValue<
  typeof TEAM_HISTORY_HISTORY_COLUMN
>;

export const TEAM_HISTORY_SUMMARY_COLUMN = Object.freeze({
  GAMES: {
    code: 1,
    name: "games",
    fullName: "GAMES",
    textContent: "Games",
    order: 1,
  },
  RATING_MIN: {
    code: 2,
    name: "rating-min",
    fullName: "RATING_MIN",
    textContent: "Min MMR",
    order: 2,
  },
  RATING_AVG: {
    code: 3,
    name: "rating-avg",
    fullName: "RATING_AVG",
    textContent: "Avg MMR",
    order: 3,
  },
  RATING_MAX: {
    code: 4,
    name: "rating-max",
    fullName: "RATING_MAX",
    textContent: "Max MMR",
    order: 4,
  },
  RATING_LAST: {
    code: 5,
    name: "rating-last",
    fullName: "RATING_LAST",
    textContent: "Last MMR",
    order: 5,
  },
  REGION_RANK_LAST: {
    code: 6,
    name: "region-rank-last",
    fullName: "REGION_RANK_LAST",
    textContent: "Last rank",
    order: 6,
  },
  REGION_TEAM_COUNT_LAST: {
    code: 7,
    name: "region-team-count-last",
    fullName: "REGION_TEAM_COUNT_LAST",
    textContent: "Last teams",
    order: 7,
  },
  LEAGUE_TYPE_MAX: {
    code: 8,
    name: "league-type-max",
    fullName: "LEAGUE_TYPE_MAX",
    textContent: "Max league",
    order: 8,
  },
} as const);
export type TeamHistorySummaryColumn = EnumValue<
  typeof TEAM_HISTORY_SUMMARY_COLUMN
>;

export const SOCIAL_MEDIA = Object.freeze({
  ALIGULAC: Object.freeze({
    code: 1,
    name: "aligulac",
    fullName: "ALIGULAC",
    baseUrl: "http://aligulac.com",
    baseUserUrl: "http://aligulac.com/players",
    order: 1,
  } as const),
  TWITCH: Object.freeze({
    code: 2,
    name: "twitch",
    fullName: "TWITCH",
    baseUrl: "https://www.twitch.tv",
    baseUserUrl: "https://www.twitch.tv",
    order: 2,
  } as const),
  LIQUIPEDIA: Object.freeze({
    code: 3,
    name: "liquipedia",
    fullName: "LIQUIPEDIA",
    baseUrl: "https://liquipedia.net",
    baseUserUrl: "https://liquipedia.net/starcraft2",
    order: 3,
  } as const),
  TWITTER: Object.freeze({
    code: 4,
    name: "twitter",
    fullName: "TWITTER",
    baseUrl: "https://twitter.com",
    baseUserUrl: "https://twitter.com",
    order: 4,
  } as const),
  INSTAGRAM: Object.freeze({
    code: 5,
    name: "instagram",
    fullName: "INSTAGRAM",
    baseUrl: "https://www.instagram.com",
    baseUserUrl: "https://www.instagram.com",
    order: 5,
  } as const),
  DISCORD: Object.freeze({
    code: 6,
    name: "discord",
    fullName: "DISCORD",
    baseUrl: "https://discord.gg",
    baseUserUrl: null,
    order: 6,
  } as const),
  YOUTUBE: Object.freeze({
    code: 7,
    name: "youtube",
    fullName: "YOUTUBE",
    baseUrl: "https://www.youtube.com",
    baseUserUrl: "https://www.youtube.com/channel",
    order: 7,
  } as const),
  UNKNOWN: Object.freeze({
    code: 8,
    name: "",
    fullName: "",
    baseUrl: null,
    baseUserUrl: null,
    order: 8,
  } as const),
  BATTLE_NET: Object.freeze({
    code: 9,
    name: "battlenet",
    fullName: "BATTLE_NET",
    baseUrl: "battlenet:://starcraft",
    baseUserUrl: "battlenet:://starcraft/profile",
    order: 9,
  } as const),
  REPLAY_STATS: Object.freeze({
    code: 10,
    name: "replaystats",
    fullName: "REPLAY_STATS",
    baseUrl: "https://sc2replaystats.com",
    baseUserUrl: "https://sc2replaystats.com/player",
    order: 10,
  } as const),
  BILIBILI: Object.freeze({
    code: 11,
    name: "bilibili",
    fullName: "BILIBILI",
    baseUrl: "https://space.bilibili.com",
    baseUserUrl: "https://space.bilibili.com",
    order: 11,
  } as const),
} as const);
export type SocialMedia = EnumValue<typeof SOCIAL_MEDIA>;

export const SORTING_ORDER = Object.freeze({
  ASC: Object.freeze({
    code: 1,
    name: "ascending",
    fullName: "ASC",
    textContent: "Ascending",
    order: 1,
  } as const),
  DESC: Object.freeze({
    code: 2,
    name: "descending",
    fullName: "DESC",
    textContent: "Descending",
    order: 2,
  } as const),
} as const);
export type SortingOrder = EnumValue<typeof SORTING_ORDER>;

export const NAVIGATION_DIRECTION = Object.freeze({
  FORWARD: Object.freeze({
    code: 1,
    name: "forward",
    fullName: "FORWARD",
    relativePosition: "after",
    order: 1,
  } as const),
  BACKWARD: Object.freeze({
    code: 2,
    name: "backward",
    fullName: "BACKWARD",
    relativePosition: "before",
    order: 2,
  } as const),
} as const);
export type NavigationDirection = EnumValue<typeof NAVIGATION_DIRECTION>;
