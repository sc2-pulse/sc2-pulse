import type { League } from "../core/domain/enums";
import {
  LEAGUE_ICON_SIZES,
  LEAGUE_ICON_URLS,
  TIER_ICON_SIZE,
  TIER_ICON_URLS,
} from "./leagueIcons";

const CLASS_NAME = "icon-chart table-image table-image-square";

// Legacy `SC2Restful.IMAGES` league icon (sized, titled by name).
export function LeagueChartIcon({ league }: { league: League }) {
  const [width, height] = LEAGUE_ICON_SIZES.get(league) ?? [
    TIER_ICON_SIZE,
    TIER_ICON_SIZE,
  ];
  return (
    <img
      src={LEAGUE_ICON_URLS.get(league)}
      alt={league.name}
      title={league.name}
      className={CLASS_NAME}
      width={width}
      height={height}
    />
  );
}

// Legacy `SC2Restful.IMAGES` "tier-N" icon; tierType is 0-based.
export function TierChartIcon({ tierType }: { tierType: number }) {
  const name = `tier-${String(tierType + 1)}`;
  return (
    <img
      src={TIER_ICON_URLS[tierType]}
      alt={name}
      title={name}
      className={CLASS_NAME}
      width={TIER_ICON_SIZE}
      height={TIER_ICON_SIZE}
    />
  );
}
