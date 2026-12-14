// League and tier icons as Vite assets (hashed URLs; unversioned /static URLs
// are cached for a year).
import bronze from "../../resources/static/icon/league/bronze.svg";
import diamond from "../../resources/static/icon/league/diamond.svg";
import gold from "../../resources/static/icon/league/gold.svg";
import grandmaster from "../../resources/static/icon/league/grandmaster.svg";
import master from "../../resources/static/icon/league/master.svg";
import platinum from "../../resources/static/icon/league/platinum.svg";
import silver from "../../resources/static/icon/league/silver.svg";
import tier1 from "../../resources/static/icon/league/tier-1.svg";
import tier2 from "../../resources/static/icon/league/tier-2.svg";
import tier3 from "../../resources/static/icon/league/tier-3.svg";
import { LEAGUE, type League } from "../core/domain/enums";

export const LEAGUE_ICON_URLS: ReadonlyMap<League, string> = new Map<
  League,
  string
>([
  [LEAGUE.BRONZE, bronze],
  [LEAGUE.SILVER, silver],
  [LEAGUE.GOLD, gold],
  [LEAGUE.PLATINUM, platinum],
  [LEAGUE.DIAMOND, diamond],
  [LEAGUE.MASTER, master],
  [LEAGUE.GRANDMASTER, grandmaster],
]);

/** By 0-based tier id. */
export const TIER_ICON_URLS: readonly string[] = [tier1, tier2, tier3];

const REM_PX = 16;

/** Legacy `SC2Restful.IMAGES` league icon sizes in pixels: width, height. */
export const LEAGUE_ICON_SIZES: ReadonlyMap<League, readonly [number, number]> =
  new Map<League, readonly [number, number]>([
    [LEAGUE.BRONZE, [REM_PX, REM_PX / 2]],
    [LEAGUE.SILVER, [REM_PX, REM_PX / 1.33]],
    [LEAGUE.GOLD, [REM_PX, REM_PX]],
    [LEAGUE.PLATINUM, [REM_PX, REM_PX]],
    [LEAGUE.DIAMOND, [REM_PX, REM_PX / 1.6]],
    [LEAGUE.MASTER, [REM_PX, REM_PX]],
    [LEAGUE.GRANDMASTER, [REM_PX, REM_PX]],
  ]);
/** Legacy tier icon size: a square. */
export const TIER_ICON_SIZE = REM_PX;
