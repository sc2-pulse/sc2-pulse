import { useMemo, type ReactNode } from "react";
import { enumOfFullName, enumOfName } from "../../../core/domain/enumUtil";
import {
  LADDER_RACE_STATS_TYPE,
  TEAM_FORMAT,
} from "../../../core/domain/enums";
import { activityQuery, leagueStatsQuery } from "../../../core/queries/stats";
import {
  STATS_RACE_DEVIATION,
  STATS_RACE_NORMALIZE,
  STATS_RACE_TYPE,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import { classNames } from "../../../ui/classNames";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useSettingState } from "../../../ui/settings";
import { Tooltip } from "../../../ui/Tooltip";
import type { StatsShown } from "../controller";
import { raceDistribution } from "../model/activity";
import {
  currentSeasonLabel,
  RACE_TEAM_COUNT_MESSAGE,
  raceLeagueTables,
  raceStatsAvailable,
} from "../model/leagueStats";
import type { StatsTabProps } from "./ActivityTab";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import {
  useLinkedTabHeight,
  useLoaded,
  useStatsSeasons,
  useStatsShown,
} from "./statsData";

export const LEAGUE_BAR_CHART: ChartSpec = {
  kind: "bar",
  stacked: false,
  xType: "category",
  zoom: null,
  xTitle: "League",
  yTitle: "%",
};

const REGIONS = ["us", "eu", "kr", "cn"] as const;

// Legacy `#stats-race`: race distribution by season and by league.
export function RaceTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return shown === null ? null : <Race shown={shown} />;
}

function Race({ shown }: { shown: StatsShown }) {
  const client = useApiClient();
  const { filter } = shown;
  const seasons = useStatsSeasons(shown);
  const ladderStats = useLoaded(activityQuery(client, filter));
  const leagueStats = useLoaded(leagueStatsQuery(client, filter));
  const headingRef = useLinkedTabHeight(
    shown,
    ladderStats !== undefined || leagueStats !== undefined,
  );
  const [typeName, setTypeName] = useSettingState(STATS_RACE_TYPE);
  const [normalized, setNormalized] = useSettingState(STATS_RACE_NORMALIZE);
  const [deviation, setDeviation] = useSettingState(STATS_RACE_DEVIATION);
  const type = enumOfName(typeName, LADDER_RACE_STATS_TYPE);
  const available = raceStatsAvailable(
    type,
    enumOfFullName(filter.queue, TEAM_FORMAT),
  );
  const seasonTable = useMemo(
    () =>
      ladderStats === undefined || seasons === undefined
        ? undefined
        : raceDistribution(
            ladderStats,
            seasons,
            enumOfName(typeName, LADDER_RACE_STATS_TYPE),
          ),
    [ladderStats, seasons, typeName],
  );
  const leagueTables = useMemo(
    () =>
      leagueStats === undefined
        ? undefined
        : raceLeagueTables(
            leagueStats,
            enumOfName(typeName, LADDER_RACE_STATS_TYPE),
            normalized,
            deviation,
          ),
    [leagueStats, typeName, normalized, deviation],
  );
  const season =
    leagueStats === undefined ? "" : currentSeasonLabel(leagueStats);
  const header = (suffix: ReactNode) => (
    <h4 className="header">
      <span className="main">{type.description}</span>
      {suffix}
    </h4>
  );
  return (
    <>
      <h3 ref={headingRef}>Race distribution</h3>
      <form
        className="form-inline form-inline-flex flex-center-wrap-gap mb-3"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <div className="form-group">
          <label htmlFor="stats-race-type" className="text-nowrap">
            Y axis
          </label>
          <select
            id="stats-race-type"
            className="form-control"
            value={typeName}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === "games-played" || value === "team-count")
                setTypeName(value);
            }}
          >
            <option value="games-played">Games</option>
            <option value="team-count">Teams</option>
          </select>
        </div>
        <div className="form-check form-check-inline">
          <input
            type="checkbox"
            id="stats-race-normalize"
            name="stats-race-normalize"
            className="form-check-input"
            checked={normalized}
            onChange={(event) => {
              setNormalized(event.currentTarget.checked);
            }}
          />
          <label
            htmlFor="stats-race-normalize"
            className="text-nowrap form-check-label"
          >
            Normalize
          </label>
        </div>
        <div className="form-check form-check-inline">
          <input
            type="checkbox"
            id="stats-race-deviation"
            name="stats-race-deviation"
            className="form-check-input"
            disabled={!normalized}
            checked={deviation}
            onChange={(event) => {
              setDeviation(event.currentTarget.checked);
            }}
          />
          <label
            htmlFor="stats-race-deviation"
            className="text-nowrap form-check-label mr-1"
          >
            Deviation
          </label>
          <Tooltip content="Deviation from ideal distribution. Normalized stats are required.">
            {(triggerProps) => (
              <span
                {...triggerProps}
                className="icofont-info text-primary"
                aria-label="Deviation from ideal distribution. Normalized stats are required."
                role="img"
              />
            )}
          </Tooltip>
        </div>
      </form>
      <div className="row no-gutters ml-3">
        <StatsChartSection
          id="games-played-race"
          title={header(" (%)")}
          spec={seasonLineChart("%")}
          table={seasonTable}
          hidden={!available}
        />
        <StatsChartSection
          id="games-played-race-league-global"
          title={header(
            <>
              , distribution by league,{" "}
              {/* Legacy shows the season after every region, Global included. */}
              <span>
                <span>Global</span> (
                <span className="season-current">{season}</span>)
              </span>
            </>,
          )}
          spec={LEAGUE_BAR_CHART}
          table={leagueTables?.global}
          hidden={!available}
          statsSection={false}
        />
        {REGIONS.map((region) => (
          <StatsChartSection
            key={region}
            id={`games-played-race-league-${region}`}
            title={header(
              <>
                , distribution by league,{" "}
                <span>
                  <img
                    src={REGION_FLAG_URLS.get(region)}
                    alt={region}
                    title={region}
                    className="table-image-long"
                  />{" "}
                  (<span className="season-current">{season}</span>)
                </span>
              </>,
            )}
            spec={LEAGUE_BAR_CHART}
            table={leagueTables?.regions.get(region)}
            hidden={!available}
            statsSection={false}
          />
        ))}
      </div>
      <p className={classNames("msg-info", available && "d-none")}>
        {available ? "" : RACE_TEAM_COUNT_MESSAGE}
      </p>
    </>
  );
}
