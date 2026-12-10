import { useMemo } from "react";
import { enumOfFullName } from "../../../core/domain/enumUtil";
import {
  LADDER_STATS_GLOBAL_VIEW_MODE,
  TEAM_FORMAT,
} from "../../../core/domain/enums";
import { activityQuery, playerBaseQuery } from "../../../core/queries/stats";
import {
  GAMES_PLAYED_NUMBER,
  STATS_GLOBAL_MODE,
  STATS_GLOBAL_REMOVE_ABNORMAL_SEASONS,
  STATS_GLOBAL_REMOVE_CURRENT_SEASON,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { FilterIcon, InfoIcon } from "../../../ui/InfoIcon";
import { useSetting, useSettingState } from "../../../ui/settings";
import type { StatsController, StatsShown } from "../controller";
import { ladderStatsTables, queueStatsTables } from "../model/activity";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import {
  useLinkedTabHeight,
  useLoaded,
  useStatsSeasons,
  useStatsShown,
} from "./statsData";

const NOT_APPLICABLE_FILTERS =
  "Some filters are not applicable: region, league";
const ACTIVITY_TIERS =
  "Games played per day tiers. Low: <0.3. Medium: 0.3-1. High: >1.";

function Filtered() {
  return <FilterIcon text={NOT_APPLICABLE_FILTERS} />;
}

function FilteredActivity() {
  return (
    <>
      {"( "}
      <Filtered />{" "}
      <InfoIcon text={ACTIVITY_TIERS} className={null} alt={ACTIVITY_TIERS} />
      {" )"}
    </>
  );
}

export interface StatsTabProps {
  controller: StatsController;
}

// Legacy `#stats-global` ("Activity"): population per season.
export function ActivityTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return shown === null ? null : <Activity shown={shown} />;
}

function Activity({ shown }: { shown: StatsShown }) {
  const client = useApiClient();
  const { filter } = shown;
  const seasons = useStatsSeasons(shown);
  const queueStats = useLoaded(
    playerBaseQuery(client, filter.queue, filter.teamType),
  );
  const ladderStats = useLoaded(activityQuery(client, filter));
  const headingRef = useLinkedTabHeight(
    shown,
    queueStats !== undefined || ladderStats !== undefined,
  );
  const [mode, setMode] = useSettingState(STATS_GLOBAL_MODE);
  const [removeAbnormal, setRemoveAbnormal] = useSettingState(
    STATS_GLOBAL_REMOVE_ABNORMAL_SEASONS,
  );
  const [removeCurrent, setRemoveCurrent] = useSettingState(
    STATS_GLOBAL_REMOVE_CURRENT_SEASON,
  );
  const gamesPerMatch = useSetting(GAMES_PLAYED_NUMBER) === "match";
  const seasonFilter = useMemo(
    () => ({ removeAbnormal, removeCurrent }),
    [removeAbnormal, removeCurrent],
  );
  const queueTables = useMemo(
    () =>
      queueStats === undefined || seasons === undefined
        ? undefined
        : queueStatsTables(queueStats, seasons, seasonFilter),
    [queueStats, seasons, seasonFilter],
  );
  const ladderTables = useMemo(
    () =>
      ladderStats === undefined || seasons === undefined
        ? undefined
        : ladderStatsTables(
            ladderStats,
            seasons,
            seasonFilter,
            gamesPerMatch
              ? enumOfFullName(filter.queue, TEAM_FORMAT).memberCount * 2
              : 1,
          ),
    [ladderStats, seasons, seasonFilter, gamesPerMatch, filter.queue],
  );
  const sections = LADDER_STATS_GLOBAL_VIEW_MODE[mode].sectionIds;
  const charts = [
    {
      id: "games-played-day",
      title: "Games played per day",
      yTitle: "Games/day",
      table: ladderTables?.gamesPlayed.daily,
    },
    {
      id: "games-played-global",
      title: "Games played",
      yTitle: "Games",
      table: ladderTables?.gamesPlayed.total,
    },
    {
      id: "team-count-day",
      title: "New teams per day",
      yTitle: "New teams/day",
      table: ladderTables?.teamCount.daily,
    },
    {
      id: "team-count-global",
      title: "Team count",
      yTitle: "Teams",
      table: ladderTables?.teamCount.total,
    },
  ];
  return (
    <>
      <h3 ref={headingRef}>Population activity</h3>
      <form
        id="stats-global-form"
        className="form-inline d-flex form-flex form-group-column flex-wrap-gap row-gap-1-5 justify-content-center mb-3"
        onSubmit={(event) => {
          event.preventDefault();
        }}
      >
        <fieldset className="form-group d-flex flex-wrap-gap-05">
          <label htmlFor="stats-global-mode">Mode</label>
          <select
            id="stats-global-mode"
            className="form-control"
            required
            value={mode}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (Object.hasOwn(LADDER_STATS_GLOBAL_VIEW_MODE, value))
                setMode(value as keyof typeof LADDER_STATS_GLOBAL_VIEW_MODE);
            }}
          >
            {Object.values(LADDER_STATS_GLOBAL_VIEW_MODE).map((viewMode) => (
              <option key={viewMode.fullName} value={viewMode.fullName}>
                {viewMode.name}
              </option>
            ))}
          </select>
        </fieldset>
        <div className="form-group checkbox d-flex align-items-center flex-wrap-gap-05">
          <input
            id="stats-global-remove-abnormal-seasons"
            type="checkbox"
            name="remove-abnormal-seasons"
            checked={removeAbnormal}
            onChange={(event) => {
              setRemoveAbnormal(event.currentTarget.checked);
            }}
          />
          <label
            className="form-check-label d-flex gap-tiny"
            htmlFor="stats-global-remove-abnormal-seasons"
          >
            Remove short seasons
          </label>
        </div>
        <div className="form-group checkbox d-flex align-items-center flex-wrap-gap-05">
          <input
            id="stats-global-remove-current-season"
            type="checkbox"
            name="remove-current-season"
            checked={removeCurrent}
            onChange={(event) => {
              setRemoveCurrent(event.currentTarget.checked);
            }}
          />
          <label
            className="form-check-label d-flex gap-tiny"
            htmlFor="stats-global-remove-current-season"
          >
            Remove current season
          </label>
        </div>
      </form>
      <div className="row no-gutters">
        {charts.map((chart) => (
          <StatsChartSection
            key={chart.id}
            id={chart.id}
            title={<h4>{chart.title}</h4>}
            spec={seasonLineChart(chart.yTitle)}
            table={chart.table}
            hidden={!sections.has(chart.id)}
          />
        ))}
        <StatsChartSection
          id="player-count-day"
          title={
            <h4>
              New players per day (<Filtered />)
            </h4>
          }
          spec={seasonLineChart("New players/day")}
          table={queueTables?.playerCount.daily}
          hidden={!sections.has("player-count-day")}
        />
        <StatsChartSection
          id="player-count-global"
          title={
            <h4>
              Player count (<Filtered />)
            </h4>
          }
          spec={seasonLineChart("Players")}
          table={queueTables?.playerCount.total}
          hidden={!sections.has("player-count-global")}
        />
        <StatsChartSection
          id="player-count-daily-activity-tier-day"
          title={
            <h4>
              New players per day by activity tier <FilteredActivity />
            </h4>
          }
          spec={seasonLineChart("Players/day")}
          table={queueTables?.activityTier.daily}
          hidden={!sections.has("player-count-daily-activity-tier-day")}
        />
        <StatsChartSection
          id="player-count-daily-activity-tier"
          title={
            <h4>
              Player count by activity tier <FilteredActivity />
            </h4>
          }
          spec={seasonLineChart("Players")}
          table={queueTables?.activityTier.total}
          hidden={!sections.has("player-count-daily-activity-tier")}
        />
      </div>
    </>
  );
}
