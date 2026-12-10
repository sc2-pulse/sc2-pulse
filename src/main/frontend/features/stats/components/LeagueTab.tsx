import { useMemo } from "react";
import { activityQuery, leagueStatsQuery } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import type { StatsShown } from "../controller";
import { leagueDistribution } from "../model/activity";
import { currentSeasonLabel, leagueRegionTable } from "../model/leagueStats";
import type { StatsTabProps } from "./ActivityTab";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import {
  useLinkedTabHeight,
  useLoaded,
  useStatsSeasons,
  useStatsShown,
} from "./statsData";

const REGION_BAR_CHART: ChartSpec = {
  kind: "bar",
  stacked: false,
  xType: "category",
  zoom: null,
  xTitle: "Date",
  yTitle: "%",
};

// Legacy `#stats-league`: league distribution by season and by region.
export function LeagueTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return shown === null ? null : <League shown={shown} />;
}

function League({ shown }: { shown: StatsShown }) {
  const client = useApiClient();
  const { filter } = shown;
  const seasons = useStatsSeasons(shown);
  const ladderStats = useLoaded(activityQuery(client, filter));
  const leagueStats = useLoaded(leagueStatsQuery(client, filter));
  const headingRef = useLinkedTabHeight(
    shown,
    ladderStats !== undefined || leagueStats !== undefined,
  );
  const [games, teams] = useMemo(
    () =>
      ladderStats === undefined || seasons === undefined
        ? [undefined, undefined]
        : [
            leagueDistribution(ladderStats, seasons, "leagueGamesPlayed"),
            leagueDistribution(ladderStats, seasons, "leagueTeamCount"),
          ],
    [ladderStats, seasons],
  );
  const regions = useMemo(
    () =>
      leagueStats === undefined ? undefined : leagueRegionTable(leagueStats),
    [leagueStats],
  );
  const season =
    leagueStats === undefined ? "" : currentSeasonLabel(leagueStats);
  return (
    <>
      <h3 ref={headingRef}>League distribution</h3>
      <div className="row no-gutters">
        <StatsChartSection
          id="games-played-league"
          title={<h4>Games played by league (%)</h4>}
          spec={seasonLineChart("%")}
          table={games}
        />
        <StatsChartSection
          id="team-count-league"
          title={<h4>Team count by league (%)</h4>}
          spec={seasonLineChart("%")}
          table={teams}
        />
        <StatsChartSection
          id="team-count-region-league"
          title={
            <h4>
              Team count by league (
              <span className="season-current">{season}</span>) (%)
            </h4>
          }
          spec={REGION_BAR_CHART}
          table={regions}
        />
      </div>
    </>
  );
}
