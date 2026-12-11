import {
  memberRaces,
  parseMainRaceThreshold,
  raceSharesTitle,
} from "../core/domain/teamRaces";
import { MULTI_RACE_MAIN_RACE_THRESHOLD } from "../core/settings/keys";
import { NAMED_CHART_COLORS } from "../core/theme/chartColors";
import { RACE_ICON_URLS } from "./raceIcons";
import { useSetting } from "./settings";

export interface MemberRacesProps {
  raceGames: Readonly<Record<string, number>> | null | undefined;
}

// Legacy `TeamUtil.createRacesElem`: the favorite race, plus a vertical bar of
// every played race when no race is dominant.
export function MemberRaces({ raceGames }: MemberRacesProps) {
  const threshold = parseMainRaceThreshold(
    useSetting(MULTI_RACE_MAIN_RACE_THRESHOLD),
  );
  const races = memberRaces(raceGames, threshold);
  if (races === null) {
    return (
      <span className="races mr-1 text-nowrap">
        <span className="race none">
          <span
            className="race-percentage race-percentage-none text-secondary table-image table-image-square"
            title="no specific race"
          />
        </span>
      </span>
    );
  }

  const title =
    races.shares === null ? undefined : raceSharesTitle(races.shares, "Games");
  return (
    <span className="races mr-1 text-nowrap" title={title}>
      <span className="race favorite">
        <img
          src={RACE_ICON_URLS.get(races.favorite)}
          alt={races.favorite.name}
          title={title ?? races.favorite.name}
          className="table-image table-image-square"
        />
      </span>
      {races.shares !== null && (
        <div className="bar segmented races" title={title}>
          {races.shares.map((share) => (
            <div
              key={share.race.name}
              style={{
                height: `${String(share.percentage)}%`,
                width: "100%",
                backgroundColor: NAMED_CHART_COLORS.get(share.race.name),
              }}
            />
          ))}
        </div>
      )}
    </span>
  );
}
