import { useMemo } from "react";
import { regionDistribution } from "../model/activity";
import type { LoadedStatsProps, StatsTabProps } from "./ActivityTab";
import { StatsCharts } from "./StatsCharts";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import { useStatsSeasons } from "./statsData";

// Region distribution by season.
export function RegionTab({ stats, status }: StatsTabProps) {
  return stats === undefined ? null : <Region stats={stats} status={status} />;
}

function Region({ stats, status }: LoadedStatsProps) {
  const { activity: ladderStats } = stats;
  const seasons = useStatsSeasons(stats);
  const [games, teams] = useMemo(
    () =>
      ladderStats === undefined || seasons === undefined
        ? [undefined, undefined]
        : [
            regionDistribution(ladderStats, seasons, "regionGamesPlayed"),
            regionDistribution(ladderStats, seasons, "regionTeamCount"),
          ],
    [ladderStats, seasons],
  );
  return (
    <>
      <h3>Region distribution</h3>
      <StatsCharts status={status}>
        <StatsChartSection
          id="games-played-region"
          title={<h4>Games played by region (%)</h4>}
          spec={seasonLineChart("%")}
          table={games}
        />
        <StatsChartSection
          id="team-count-region"
          title={<h4>Team count by region (%)</h4>}
          spec={seasonLineChart("%")}
          table={teams}
        />
      </StatsCharts>
    </>
  );
}
