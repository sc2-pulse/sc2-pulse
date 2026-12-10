import { useMemo } from "react";
import { activityQuery } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import type { StatsShown } from "../controller";
import { regionDistribution } from "../model/activity";
import type { StatsTabProps } from "./ActivityTab";
import { seasonLineChart, StatsChartSection } from "./StatsChartSection";
import {
  useLinkedTabHeight,
  useLoaded,
  useStatsSeasons,
  useStatsShown,
} from "./statsData";

// Legacy `#stats-region`: region distribution by season.
export function RegionTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return shown === null ? null : <Region shown={shown} />;
}

function Region({ shown }: { shown: StatsShown }) {
  const client = useApiClient();
  const seasons = useStatsSeasons(shown);
  const ladderStats = useLoaded(activityQuery(client, shown.filter));
  const headingRef = useLinkedTabHeight(shown, ladderStats !== undefined);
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
      <div className="row no-gutters">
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
      </div>
    </>
  );
}
