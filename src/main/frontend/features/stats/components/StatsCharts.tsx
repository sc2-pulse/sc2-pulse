import type { ReactNode } from "react";
import type { LoadingStatus } from "../../../core/domain/enums";
import { classNames } from "../../../ui/classNames";
import { FloatingLoadingIndicator } from "../../../ui/LoadingIndicator";

export interface StatsChartsProps {
  /** Of the filter's stats: these charts may be an older filter's. */
  status: LoadingStatus;
  className?: string;
  children: ReactNode;
}

/** The charts of a stats tab; the loading status is between their titles. */
export function StatsCharts({ status, className, children }: StatsChartsProps) {
  return (
    <div className={classNames("row no-gutters position-relative", className)}>
      <FloatingLoadingIndicator status={status} />
      {children}
    </div>
  );
}
