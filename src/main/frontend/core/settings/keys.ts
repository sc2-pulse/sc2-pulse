// Settings shared by core modules and the settings tab. Feature settings move
// here from legacy together with their feature (plan §7.4), with identical
// keys. Defaults are the legacy form defaults.

import { defineRadioGroup } from "./radioGroup";
import {
  BOOLEAN_CODEC,
  choiceCodec,
  defineSetting,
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
