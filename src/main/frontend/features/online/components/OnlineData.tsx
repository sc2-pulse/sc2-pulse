import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { seasonStateQuery } from "../../../core/queries/seasonState";
import { GAMES_PLAYED_NUMBER } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { Chart } from "../../../ui/chart/Chart";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import { classNames } from "../../../ui/classNames";
import { useSetting } from "../../../ui/settings";
import { onlineChartTable, type OnlineParams } from "../model";

const PLAYERS_CHART: ChartSpec = {
  kind: "bar",
  stacked: true,
  xType: "time",
  zoom: "x",
  xTitle: "Date",
  yTitle: "Players",
};
const GAMES_CHART: ChartSpec = { ...PLAYERS_CHART, yTitle: "Games" };

export interface OnlineDataProps {
  params: OnlineParams;
}

export function OnlineData({ params }: OnlineDataProps) {
  const client = useApiClient();
  // The controller loaded it before showing; never refetched here.
  const { data } = useQuery({
    ...seasonStateQuery(client, params.to, params.period),
    staleTime: Infinity,
  });
  const players = useMemo(
    () => onlineChartTable(data ?? [], "playerCount"),
    [data],
  );
  const games = useMemo(
    () => onlineChartTable(data ?? [], "gamesPlayed"),
    [data],
  );
  // Game counts are only meaningful when a match counts per participant.
  const gamesVisible = useSetting(GAMES_PLAYED_NUMBER) === "participant";
  if (data === undefined) return null;
  return (
    <div id="online-data" className="row no-gutters">
      <section id="online-players" className="col-lg-12 mb-3">
        <h3>Players</h3>
        <Chart id="online-players" spec={PLAYERS_CHART} table={players} />
      </section>
      <section
        id="online-games"
        className={classNames("col-lg-12 mb-3", !gamesVisible && "d-none")}
      >
        <h3>Games</h3>
        <p>
          The &quot;games played&quot; numbers are not 100% precise. The reason
          for this is that &quot;games played&quot; stats are reset when the
          player manually leaves their division. Some players have thousands of
          games played, so they create huge negative distortions when they leave
          a division. This is why you can see zero games played for some hours.
        </p>
        <Chart id="online-games" spec={GAMES_CHART} table={games} />
      </section>
    </div>
  );
}
