// Settings shared by core modules and the settings tab. Feature settings move
// here from legacy together with their feature (plan §7.4), with identical
// keys. Defaults are the legacy form defaults.

import { defineRadioGroup } from "./radioGroup";
import {
  BOOLEAN_CODEC,
  choiceCodec,
  defineSetting,
  MULTI_VALUE_CODEC,
  STRING_CODEC,
} from "./setting";

// The theme radio group: legacy stores every radio's `checked` by element id.
export const THEME_DEVICE = defineSetting("theme-device", BOOLEAN_CODEC, false);
export const THEME_LIGHT = defineSetting("theme-light", BOOLEAN_CODEC, false);
export const THEME_DARK = defineSetting("theme-dark", BOOLEAN_CODEC, false);
export const THEME_GROUP = defineRadioGroup(
  [
    { value: "device", setting: THEME_DEVICE },
    { value: "light", setting: THEME_LIGHT },
    { value: "dark", setting: THEME_DARK },
  ],
  "device",
);

export const CHART_HEIGHT_HIGH = defineSetting(
  "chart-height-high",
  BOOLEAN_CODEC,
  false,
);
export const CHART_HEIGHT_MEDIUM = defineSetting(
  "chart-height-medium",
  BOOLEAN_CODEC,
  false,
);
export const CHART_HEIGHT_LOW = defineSetting(
  "chart-height-low",
  BOOLEAN_CODEC,
  false,
);
export const CHART_HEIGHT_GROUP = defineRadioGroup(
  [
    { value: "high", setting: CHART_HEIGHT_HIGH },
    { value: "medium", setting: CHART_HEIGHT_MEDIUM },
    { value: "low", setting: CHART_HEIGHT_LOW },
  ],
  "medium",
);

export const CHART_TOOLTIP_POSITION = defineSetting(
  "chart-tooltip-position",
  choiceCodec(["dataXCursorY", "cursorXCursorY", "average"]),
  "dataXCursorY",
);
export const CHART_TOOLTIP_X_ALIGN = defineSetting(
  "chart-tooltip-x-align",
  choiceCodec(["left", "center", "right", "auto"]),
  "left",
);
export const CHART_TOOLTIP_Y_ALIGN = defineSetting(
  "chart-tooltip-y-align",
  choiceCodec(["top", "center", "bottom", "auto"]),
  "bottom",
);
export const CHART_MMR_TOOLTIP_LAYOUT = defineSetting(
  "chart-mmr-tooltip-layout",
  choiceCodec(["vertical", "horizontal"]),
  "vertical",
);
export const CHART_BEGIN_AT_ZERO = defineSetting(
  "chart-begin-at-zero",
  BOOLEAN_CODEC,
  true,
);

/** Whether a 1v1 match counts as 1 or 2 games in the stats. */
export const GAMES_PLAYED_NUMBER = defineSetting(
  "settings-games-played-number",
  choiceCodec(["match", "participant"]),
  "match",
);

export const PLAYER_SEARCH_STATS_INCLUDE_PREVIOUS = defineSetting(
  "player-search-stats-include-previous",
  BOOLEAN_CODEC,
  true,
);
export const PLAYER_SEARCH_STATS_GRAY_OUT_PREVIOUS = defineSetting(
  "player-search-stats-gray-out-previous",
  BOOLEAN_CODEC,
  true,
);

/**
 * Number input text, stored as typed (legacy readers `parseInt` it, 0 disables
 * the bar, an empty value means the default).
 */
export const MULTI_RACE_MAIN_RACE_THRESHOLD = defineSetting(
  "multi-race-main-race-threshold",
  STRING_CODEC,
  "75",
);

export const CHEATERS_VISIBLE = defineSetting(
  "cheaters-visible",
  BOOLEAN_CODEC,
  false,
);

// Settings tab: close embedded (no-popup) modals by clicking the side columns.
export const EMBED_BACKDROP_CLOSE = defineSetting(
  "embed-backdrop-close",
  BOOLEAN_CODEC,
  false,
);

// Stats tabs (legacy StatsUtil). Number inputs are stored as typed, like
// legacy; readers parse them and fall back to the defaults.

export const STATS_GLOBAL_MODE = defineSetting(
  "stats-global-mode",
  choiceCodec(["MIXED", "NORMALIZED", "RAW", "MAX"]),
  "MIXED",
);
export const STATS_GLOBAL_REMOVE_ABNORMAL_SEASONS = defineSetting(
  "stats-global-remove-abnormal-seasons",
  BOOLEAN_CODEC,
  true,
);
export const STATS_GLOBAL_REMOVE_CURRENT_SEASON = defineSetting(
  "stats-global-remove-current-season",
  BOOLEAN_CODEC,
  true,
);

export const STATS_RACE_TYPE = defineSetting(
  "stats-race-type",
  choiceCodec(["games-played", "team-count"]),
  "team-count",
);
export const STATS_RACE_NORMALIZE = defineSetting(
  "stats-race-normalize",
  BOOLEAN_CODEC,
  false,
);
/** Only applies to normalized stats. */
export const STATS_RACE_DEVIATION = defineSetting(
  "stats-race-deviation",
  BOOLEAN_CODEC,
  false,
);

/** "leagueId,tierId" values of the selected league tiers. */
export const STATS_MATCH_UP_LEAGUE = defineSetting(
  "stats-match-up-league",
  MULTI_VALUE_CODEC,
  ["5,0", "6,0"],
);
export const STATS_MATCH_UP_RACE_TERRAN = defineSetting(
  "stats-match-up-race-TERRAN",
  BOOLEAN_CODEC,
  true,
);
export const STATS_MATCH_UP_RACE_PROTOSS = defineSetting(
  "stats-match-up-race-PROTOSS",
  BOOLEAN_CODEC,
  true,
);
export const STATS_MATCH_UP_RACE_ZERG = defineSetting(
  "stats-match-up-race-ZERG",
  BOOLEAN_CODEC,
  true,
);
export const STATS_MATCH_UP_RACE_RANDOM = defineSetting(
  "stats-match-up-race-RANDOM",
  BOOLEAN_CODEC,
  false,
);
/** Only applies to a single league tier. */
export const STATS_MATCH_UP_CROSS_TIER = defineSetting(
  "stats-match-up-cross-tier",
  BOOLEAN_CODEC,
  false,
);
/** Win rate chart y range around 50, 0 fits the data. */
export const STATS_MATCH_UP_WIN_RATE_FOV = defineSetting(
  "stats-match-up-win-rate-fov",
  STRING_CODEC,
  "15",
);
/** Minutes per duration chart point. */
export const STATS_MATCH_UP_GROUP_DURATION = defineSetting(
  "stats-match-up-group-duration",
  STRING_CODEC,
  "3",
);
export const STATS_MATCH_UP_HIGHLIGHT = defineSetting(
  "stats-match-up-highlight",
  choiceCodec(["win-rate", "games"]),
  "win-rate",
);
/** Win rate deviation from 50 highlighted at full intensity. */
export const STATS_MATCH_UP_WIN_RATE_HIGHLIGHT_THRESHOLD = defineSetting(
  "stats-match-up-win-rate-highlight-threshold",
  STRING_CODEC,
  "5",
);
export const STATS_MATCH_UP_COLOR = defineSetting(
  "stats-match-up-color",
  choiceCodec(["red-green", "race"]),
  "race",
);

// Clan search form (legacy ClanUtil); number inputs are stored as typed, an
// empty value means no filter.

export const CLAN_SEARCH_ACTIVE_MEMBERS_MIN = defineSetting(
  "clan-search-active-members-min",
  STRING_CODEC,
  "",
);
export const CLAN_SEARCH_ACTIVE_MEMBERS_MAX = defineSetting(
  "clan-search-active-members-max",
  STRING_CODEC,
  "",
);
export const CLAN_SEARCH_AVG_MMR_MIN = defineSetting(
  "clan-search-avg-mmr-min",
  STRING_CODEC,
  "",
);
export const CLAN_SEARCH_AVG_MMR_MAX = defineSetting(
  "clan-search-avg-mmr-max",
  STRING_CODEC,
  "",
);
export const CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MIN = defineSetting(
  "clan-search-games-per-active-member-per-day-min",
  STRING_CODEC,
  "",
);
export const CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MAX = defineSetting(
  "clan-search-games-per-active-member-per-day-max",
  STRING_CODEC,
  "",
);
/** Empty for all regions. */
export const CLAN_SEARCH_REGION = defineSetting(
  "clan-search-region",
  choiceCodec(["", "US", "EU", "KR", "CN"]),
  "",
);
/** A `CLAN_CURSOR` field; settings migration converts legacy full names. */
export const CLAN_SEARCH_SORT_BY = defineSetting(
  "clan-search-sort-by",
  choiceCodec([
    "members",
    "activeMembers",
    "gamesPerActiveMemberPerDay",
    "avgRating",
  ]),
  "activeMembers",
);

// Team search form (legacy TeamUtil `.serializable` selects).

export const TEAM_SEARCH_QUEUE = defineSetting(
  "search-team-queue",
  choiceCodec(["LOTV_1V1", "LOTV_2V2", "LOTV_3V3", "LOTV_4V4", "LOTV_ARCHON"]),
  "LOTV_1V1",
);
export const TEAM_SEARCH_LEAGUE = defineSetting(
  "search-team-league",
  choiceCodec([
    "BRONZE",
    "SILVER",
    "GOLD",
    "PLATINUM",
    "DIAMOND",
    "MASTER",
    "GRANDMASTER",
  ]),
  "BRONZE",
);
/** Empty for all regions. */
export const TEAM_SEARCH_REGION = defineSetting(
  "search-team-region",
  choiceCodec(["", "US", "EU", "KR", "CN"]),
  "",
);
/** The shown teams' order, descending. */
export const TEAM_SEARCH_SORT = defineSetting(
  "search-team-sort",
  choiceCodec(["lastPlayedTimestamp", "rating"]),
  "lastPlayedTimestamp",
);

/**
 * The MMR history form of a section (legacy `fragments/section ::
 * form-mmr-history`), keyed by its id prefix: "team-mmr" (team MMR history),
 * "mmr" (the character MMR tab).
 */
export function mmrHistorySettings(prefix: string) {
  return Object.freeze({
    yAxis: defineSetting(
      `${prefix}-y-axis`,
      choiceCodec(["mmr", "percent-region"]),
      "mmr",
    ),
    /** Days; the raw input value, empty for all time. */
    depth: defineSetting(`${prefix}-depth`, STRING_CODEC, ""),
    bestRace: defineSetting(`${prefix}-best-race`, BOOLEAN_CODEC, false),
    endOfSeason: defineSetting(`${prefix}-season-last`, BOOLEAN_CODEC, false),
    timeAxis: defineSetting(`${prefix}-x-type`, BOOLEAN_CODEC, true),
    seasons: defineSetting(`${prefix}-seasons`, BOOLEAN_CODEC, true),
    patches: defineSetting(`${prefix}-patches`, BOOLEAN_CODEC, false),
    leagues: defineSetting(`${prefix}-leagues`, BOOLEAN_CODEC, false),
    tierThresholds: defineSetting(
      `${prefix}-tier-thresholds`,
      BOOLEAN_CODEC,
      true,
    ),
    zoom: defineSetting(`${prefix}-zoom`, BOOLEAN_CODEC, true),
  });
}
export type MmrHistorySettings = ReturnType<typeof mmrHistorySettings>;

export const TEAM_MMR_HISTORY = mmrHistorySettings("team-mmr");

/**
 * The versus match type select (`matches-type-versus`, "all" or a match type
 * name); the entity buffer's versus link passes it on.
 */
export const VERSUS_MATCH_TYPE = defineSetting(
  "matches-type-versus",
  STRING_CODEC,
  "all",
);

// Match lists (legacy MatchUtil users).

/**
 * The character match type select (`matches-type`, "all" or a match type
 * name). Match table versus links pass it on in every view (legacy
 * `VersusUtil.getVersusUrl("matches-type")`).
 */
export const CHARACTER_MATCH_TYPE = defineSetting(
  "matches-type",
  STRING_CODEC,
  "all",
);

// VOD search form (legacy VODUtil `.serializable` inputs); number inputs are
// stored as typed, an empty value means no filter.

const VOD_RACE_CODEC = choiceCodec(["", "TERRAN", "PROTOSS", "ZERG", "RANDOM"]);

/** The point of view's race; empty for any. */
export const VOD_SEARCH_RACE = defineSetting(
  "vod-search-race",
  VOD_RACE_CODEC,
  "",
);
/** The opponent's race; empty for any. */
export const VOD_SEARCH_VERSUS_RACE = defineSetting(
  "vod-search-versus-race",
  VOD_RACE_CODEC,
  "",
);
export const VOD_SEARCH_RATING_MIN = defineSetting(
  "vod-search-rating-min",
  STRING_CODEC,
  "",
);
export const VOD_SEARCH_RATING_MAX = defineSetting(
  "vod-search-rating-max",
  STRING_CODEC,
  "",
);
/** Minutes. */
export const VOD_SEARCH_DURATION_MIN = defineSetting(
  "vod-search-duration-min",
  STRING_CODEC,
  "",
);
/** Minutes. */
export const VOD_SEARCH_DURATION_MAX = defineSetting(
  "vod-search-duration-max",
  STRING_CODEC,
  "",
);
/** A map id; empty for any. Ids of other seasons' maps are ignored. */
export const VOD_SEARCH_MAP = defineSetting("vod-search-map", STRING_CODEC, "");
export const VOD_SEARCH_INCLUDE_SUB_ONLY = defineSetting(
  "vod-search-include-sub-only",
  BOOLEAN_CODEC,
  false,
);
/** The character's matches' teams as they were at the match (legacy default on). */
export const CHARACTER_MATCHES_HISTORICAL_MMR = defineSetting(
  "matches-historical-mmr",
  BOOLEAN_CODEC,
  true,
);
/** The group view's Teams tab queue (legacy `#group-teams-queue`). */
export const GROUP_TEAMS_QUEUE = defineSetting(
  "group-teams-queue",
  choiceCodec(["LOTV_1V1", "LOTV_2V2", "LOTV_3V3", "LOTV_4V4", "LOTV_ARCHON"]),
  "LOTV_1V1",
);
/** The group match type select (`matches-type-group`, "all" or a match type name). */
export const GROUP_MATCH_TYPE = defineSetting(
  "matches-type-group",
  STRING_CODEC,
  "all",
);
/** The group matches' teams as they were at the match (legacy default on). */
export const GROUP_MATCHES_HISTORICAL_MMR = defineSetting(
  "matches-historical-mmr-group",
  BOOLEAN_CODEC,
  true,
);
/** The versus matches' teams as they were at the match (legacy default on). */
export const VERSUS_MATCHES_HISTORICAL_MMR = defineSetting(
  "matches-historical-mmr-versus",
  BOOLEAN_CODEC,
  true,
);
/** The VOD matches' teams as they were at the match (legacy default on). */
export const VOD_MATCHES_HISTORICAL_MMR = defineSetting(
  "matches-historical-mmr-vod",
  BOOLEAN_CODEC,
  true,
);
/** The moderators' reports tab shows only unreviewed evidence (legacy `#character-report-only-unreviewed`). */
export const CHARACTER_REPORT_ONLY_UNREVIEWED = defineSetting(
  "character-report-only-unreviewed",
  BOOLEAN_CODEC,
  false,
);

// The reveal view's log filter (legacy serializable selects): "ALL",
// "EXCLUDE_SYSTEM" or a revealer's account id; "ALL" or an action.
export const REVEAL_LOG_REVEALER = defineSetting(
  "reveal-log-revealer",
  STRING_CODEC,
  "EXCLUDE_SYSTEM",
);
export const REVEAL_LOG_ACTION = defineSetting(
  "reveal-log-action",
  STRING_CODEC,
  "ALL",
);
