import type { ReactNode } from "react";
import type { ChartTable } from "../../../core/charts/datasets";
import { Chart } from "../../../ui/chart/Chart";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import { classNames } from "../../../ui/classNames";

/** Values by season. */
export function seasonLineChart(yTitle: string): ChartSpec {
  return {
    kind: "line",
    stacked: false,
    xType: "category",
    zoom: null,
    xTitle: "Date",
    yTitle,
  };
}

export interface StatsChartSectionProps {
  id: string;
  title: ReactNode;
  spec: ChartSpec;
  /** Undefined: the stats failed to load. */
  table: ChartTable<string> | undefined;
  hidden?: boolean;
  /**
   * Has the `stats-section` look (default); the charts by league and region
   * don't.
   */
  statsSection?: boolean;
}

// A chart section: half width, auto height.
export function StatsChartSection({
  id,
  title,
  spec,
  table,
  hidden = false,
  statsSection = true,
}: StatsChartSectionProps) {
  return (
    <section
      id={id}
      className={classNames(
        "col-lg-6 mb-3",
        statsSection && "stats-section",
        hidden && "d-none",
      )}
    >
      {title}
      <Chart id={id} spec={spec} table={table ?? null} />
    </section>
  );
}
