import type { League, Race } from "../core/domain/enums";
import {
  LEAGUE_ICON_SIZES,
  LEAGUE_ICON_URLS,
  TIER_ICON_SIZE,
  TIER_ICON_URLS,
} from "./leagueIcons";
import { RACE_ICON_URLS } from "./raceIcons";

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

// Legacy `ElementUtil.createRaceImage`: the `SC2Restful.IMAGES` race icon, or
// a "no specific race" placeholder.
export function RaceChartIcon({ race }: { race: Race | null }) {
  if (race === null)
    return (
      <span
        className="race-percentage race-percentage-none text-secondary table-image table-image-square"
        title="no specific race"
      />
    );
  return (
    <img
      src={RACE_ICON_URLS.get(race)}
      alt={race.name}
      title={race.name}
      className={CLASS_NAME}
      width={TIER_ICON_SIZE}
      height={TIER_ICON_SIZE}
    />
  );
}
