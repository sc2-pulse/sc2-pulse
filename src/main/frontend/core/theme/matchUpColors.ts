// Colors of the match-up matrix's highlighted cells, ported from legacy
// MatrixUI and StatsUtil `addMapFilmSummaryRaceColors`. The race colors differ
// from the charts' ones (`chartColors.ts`): these are for text and cell
// backgrounds.

import { RACE, type Race, type Theme } from "../domain/enums";
import { divideColor } from "./colors";

/** Text colors of values below, at and above the middle. */
export interface HighlightColors {
  readonly negative: string;
  readonly neutral: string;
  readonly positive: string;
}

/** Cell backgrounds by theme; the highlight sets their opacity. */
export type HighlightBackgroundColors = Readonly<
  Record<
    Theme["name"],
    { readonly negative: string; readonly positive: string }
  >
>;

export const HIGHLIGHT_NEUTRAL_COLOR = "rgba(128, 128, 128)";
export const HIGHLIGHT_COLORS: HighlightColors = {
  negative: "rgba(220, 53, 69)",
  neutral: HIGHLIGHT_NEUTRAL_COLOR,
  positive: "rgba(40, 167, 69)",
};
export const HIGHLIGHT_BACKGROUND_COLORS: HighlightBackgroundColors = {
  dark: { negative: "rgba(110, 26, 35, 1)", positive: "rgba(20, 83, 35, 1)" },
  light: {
    negative: "rgba(220, 53, 69, 1)",
    positive: "rgba(40, 167, 69, 1)",
  },
};

export const RACE_HIGHLIGHT_COLORS: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>([
  [RACE.TERRAN, "rgba(53, 123, 167, 1)"],
  [RACE.PROTOSS, "rgba(167, 150, 2, 1)"],
  [RACE.ZERG, "rgba(167, 40, 167, 1)"],
  [RACE.RANDOM, "rgba(128, 128, 128, 1)"],
]);

const RACE_LIGHT_BACKGROUND_COLORS: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>([
  [RACE.TERRAN, "rgba(53, 123, 255, 1)"],
  [RACE.PROTOSS, "rgba(255, 192, 0, 1)"],
  [RACE.ZERG, "rgba(255, 40, 255, 1)"],
  [RACE.RANDOM, "rgba(128, 128, 128, 1)"],
]);
const RACE_DARK_BACKGROUND_COLORS: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>(
  Array.from(RACE_LIGHT_BACKGROUND_COLORS, ([race, color]) => [
    race,
    divideColor(color, race === RACE.RANDOM ? 1.1 : 2),
  ]),
);
export const RACE_HIGHLIGHT_BACKGROUND_COLORS: Readonly<
  Record<Theme["name"], ReadonlyMap<Race, string>>
> = {
  light: RACE_LIGHT_BACKGROUND_COLORS,
  dark: RACE_DARK_BACKGROUND_COLORS,
};
