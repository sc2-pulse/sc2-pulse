import type { League } from "../../core/domain/enums";
import {
  LEAGUE_ICON_SIZES,
  LEAGUE_ICON_URLS,
  TIER_ICON_SIZE,
} from "../leagueIcons";

const leagueImages = new Map<League, HTMLImageElement>();

/**
 * League icons for canvas point styles (legacy `SC2Restful.IMAGES`); created
 * on first use and shared, so they are loaded once.
 */
export function leagueChartImage(league: League): HTMLImageElement {
  let image = leagueImages.get(league);
  if (image === undefined) {
    const [width, height] = LEAGUE_ICON_SIZES.get(league) ?? [
      TIER_ICON_SIZE,
      TIER_ICON_SIZE,
    ];
    image = new Image(width, height);
    image.src = LEAGUE_ICON_URLS.get(league) ?? "";
    image.alt = league.name;
    leagueImages.set(league, image);
  }
  return image;
}
