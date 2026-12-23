import { useMemo } from "react";
import { regionDistribution } from "../model/activity";
import type { LoadedStatsProps, StatsTabProps } from "./ActivityTab";
import { StatsCharts } from "./StatsCharts";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import { useLinkedTabHeight, useStatsSeasons } from "./statsData";

// Legacy `#stats-region`: region distribution by season.
export function RegionTab({ stats, status }: StatsTabProps) {
  return stats === undefined ? null : <Region stats={stats} status={status} />;
}

function Region({ stats, status }: LoadedStatsProps) {
  const { activity: ladderStats } = stats;
  const seasons = useStatsSeasons(stats);
  const headingRef = useLinkedTabHeight(stats, ladderStats !== undefined);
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
      <h3 ref={headingRef}>Region distribution</h3>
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
