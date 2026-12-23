import { useMemo } from "react";
import type { LadderSeasonState } from "../../../core/queries/seasonState";
import { GAMES_PLAYED_NUMBER } from "../../../core/settings/keys";
import { Chart } from "../../../ui/chart/Chart";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import { classNames } from "../../../ui/classNames";
import { useSetting } from "../../../ui/settings";
import { onlineChartTable } from "../model";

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
  states: readonly LadderSeasonState[];
}

export function OnlineData({ states }: OnlineDataProps) {
  const players = useMemo(
    () => onlineChartTable(states, "playerCount"),
    [states],
  );
  const games = useMemo(
    () => onlineChartTable(states, "gamesPlayed"),
    [states],
  );
  // Game counts are only meaningful when a match counts per participant.
  const gamesVisible = useSetting(GAMES_PLAYED_NUMBER) === "participant";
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
