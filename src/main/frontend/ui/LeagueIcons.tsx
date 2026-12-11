import type { League } from "../core/domain/enums";
import { classNames } from "./classNames";
import { LEAGUE_ICON_URLS, TIER_ICON_URLS } from "./leagueIcons";

export interface LeagueIconsProps {
  league: League;
  /** 0-based; null hides the tier icon but keeps its space. */
  tierType: number | null | undefined;
  className?: string;
}

// Legacy `TeamUtil.createLeagueDivFromEnum`.
export function LeagueIcons({ league, tierType, className }: LeagueIconsProps) {
  const tierName = `tier-${String(tierType != null ? tierType + 1 : 1)}`;
  return (
    <div className={classNames("text-nowrap", className)}>
      <img
        src={LEAGUE_ICON_URLS.get(league)}
        alt={league.name}
        title={league.name}
        className="table-image table-image-square mr-1"
      />
      <img
        src={TIER_ICON_URLS[tierType ?? 0]}
        alt={tierName}
        title={tierName}
        className={
          tierType == null
            ? "table-image-additional invisible"
            : "table-image-additional"
        }
      />
    </div>
  );
}
