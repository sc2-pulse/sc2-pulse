import { useState, type ReactNode } from "react";
import {
  LEAGUE,
  type League,
  type LoadingStatus,
} from "../../../core/domain/enums";
import { LeagueChartIcon, TierChartIcon } from "../../../ui/ChartIcons";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { Tooltip } from "../../../ui/Tooltip";
import { classNames } from "../../../ui/classNames";
import { useFormats } from "../../../ui/formats";
import {
  NUMERIC_SUMMARY_COLUMNS,
  summaryCellText,
  tierProgress,
  type TierProgress,
} from "../model/summary";

import { shownTeamName, type ShownSummary } from "./useMmrHistory";

// Complete class names: a scan of the sources finds them.
const LEAGUE_BACKGROUND_CLASSES: ReadonlyMap<League, string> = new Map<
  League,
  string
>([
  [LEAGUE.BRONZE, "bg-bronze"],
  [LEAGUE.SILVER, "bg-silver"],
  [LEAGUE.GOLD, "bg-gold"],
  [LEAGUE.PLATINUM, "bg-platinum"],
  [LEAGUE.DIAMOND, "bg-diamond"],
  [LEAGUE.MASTER, "bg-master"],
  [LEAGUE.GRANDMASTER, "bg-grandmaster"],
]);

export interface MmrSummaryTablesProps {
  prefix: string;
  teamNameHeader: string;
  status: LoadingStatus;
  /** Null before the first load and after a failure. */
  summary: ShownSummary | null;
  /** The team name cells' content; the name by default. */
  renderTeamName?: ((legacyUid: string) => ReactNode) | undefined;
}

// Legacy `mmr-history` summary and tier progress tables
// (`updateGamesAndAverageMmrTable`, `updateTierProgressTable`).
export function MmrSummaryTables({
  prefix,
  teamNameHeader,
  status,
  summary,
  renderTeamName = (legacyUid) =>
    summary === null ? null : shownTeamName(summary.teams, legacyUid),
}: MmrSummaryTablesProps) {
  const rows = summary?.rows ?? null;
  // Legacy set the progress table's team header with the first summary.
  const [summaryShown, setSummaryShown] = useState(false);
  if (rows !== null && !summaryShown) setSummaryShown(true);
  return (
    <>
      <div
        id={`${prefix}-summary-table-container`}
        className={`mmr-summary-table-container position-relative container-loading ${status.className}`}
      >
        {rows !== null && <FloatingLoadingIndicator status={status} />}
        <div className="table-responsive">
          <table
            id={`${prefix}-summary-table`}
            className="mmr-summary-table table inline-table table-sm table-hover"
          >
            <thead>
              <tr>
                <th scope="col">{teamNameHeader}</th>
                {NUMERIC_SUMMARY_COLUMNS.map((column) => (
                  <th key={column.fullName} scope="col">
                    {column.textContent}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows?.map((row) => (
                <tr key={row.legacyUid}>
                  <td>{renderTeamName(row.legacyUid)}</td>
                  {NUMERIC_SUMMARY_COLUMNS.map((column) => (
                    <td key={column.fullName}>
                      {summaryCellText(column, row.values[column.fullName])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows === null && <LoadingIndicator status={status} />}
      </div>
      <div className="mmr-summary-tier-progress-table-container table-responsive flex-grow-1">
        <table
          id={`${prefix}-tier-progress-table`}
          className="tier-progress-table table table-sm table-hover"
        >
          <thead>
            <tr>
              <th scope="col">
                {summaryShown ? (
                  teamNameHeader
                ) : (
                  <>
                    <br />
                    Race
                  </>
                )}
              </th>
              <Tooltip content="Tier progress based on regional rank/top% and official tier thresholds for LotV">
                {(triggerProps) => (
                  <th {...triggerProps} scope="col" className="hoverable">
                    <br />
                    Progress
                  </th>
                )}
              </Tooltip>
            </tr>
          </thead>
          <tbody>
            {rows?.map((row) => {
              const progress = tierProgress(
                row.values.REGION_RANK_LAST,
                row.values.REGION_TEAM_COUNT_LAST,
              );
              return (
                progress !== null && (
                  <tr key={row.legacyUid}>
                    <td>{renderTeamName(row.legacyUid)}</td>
                    <td className="cell-main">
                      <TierProgressBar progress={progress} />
                    </td>
                  </tr>
                )
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

// Legacy `createTierProgress` with `ElementUtil.createProgressBar`.
function TierProgressBar({ progress }: { progress: TierProgress }) {
  const { decimal } = useFormats();
  const { current, next, min, max, value, percent } = progress;
  return (
    <div className="text-nowrap d-flex gap-tiny">
      <LeagueChartIcon league={current.league} />
      <TierChartIcon tierType={current.tierType} />
      <Tooltip
        content={
          `range: ${decimal.format(min)}-${decimal.format(max)}, ` +
          `val: ${decimal.format(value)}, ` +
          `progress: ${decimal.format(percent)}%`
        }
      >
        {(triggerProps) => (
          <div {...triggerProps} className="progress tier-progress flex-grow-1">
            <div
              className={classNames(
                "progress-bar",
                LEAGUE_BACKGROUND_CLASSES.get(current.league),
              )}
              role="progressbar"
              aria-label="Progress to the next tier"
              style={{ width: `${String(percent)}%` }}
              aria-valuenow={value}
              aria-valuemin={min}
              aria-valuemax={max}
            />
          </div>
        )}
      </Tooltip>
      <LeagueChartIcon league={next.league} />
      <TierChartIcon tierType={next.tierType} />
    </div>
  );
}
