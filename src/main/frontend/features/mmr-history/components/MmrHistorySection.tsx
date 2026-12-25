import type { ReactNode } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import type { MmrHistorySettings } from "../../../core/settings/keys";
import { FullscreenToggle } from "../../../ui/FullscreenToggle";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useFormats } from "../../../ui/formats";
import type { Formats } from "../../../core/domain/format";
import { historyEntryCount } from "../model/history";
import type { MmrQueueData } from "../queries";
import { MmrHistoryChart } from "./MmrHistoryChart";
import { MmrHistoryForm, type MmrQueueSelect } from "./MmrHistoryForm";
import { MmrSummaryTables } from "./MmrSummaryTables";
import { useMmrHistory, type ShownHistory } from "./useMmrHistory";

// Complete class names: a scan of the sources finds them.
const SIZE_CLASS_NAMES = {
  s: "mmr-history mmr-history-s",
  l: "mmr-history mmr-history-l",
} as const;

export interface MmrHistorySectionProps {
  /** Element ids and setting keys derive from it ("team-mmr"). */
  prefix: string;
  keys: MmrHistorySettings;
  /** Null without teams, e.g. while they load; memoized. */
  teams: MmrQueueData | null;
  /** False while nothing should be loaded, e.g. the tab isn't shown. */
  enabled?: boolean | undefined;
  /**
   * The request of the teams, if the history waits for it: its parts show it
   * while it runs or if it failed.
   */
  teamsStatus?: LoadingStatus | undefined;
  /** "Team"; the character tab names races. */
  teamNameHeader: string;
  /** Side panel (s) or stacked (l). */
  size: "s" | "l";
  /** Id of the element the fullscreen toggle enlarges. */
  fullscreenTargetId: string;
  /** The section's id if it isn't the tab pane's. */
  id?: string | undefined;
  /** The character tab's team format filter, with the best race control. */
  queueSelect?: MmrQueueSelect | undefined;
  /**
   * The team names of the summary tables and the chart tooltip, e.g. race
   * icons; the name by default. Stable.
   */
  renderTeamName?: ((legacyUid: string) => ReactNode) | undefined;
  /**
   * The order of the chart's teams by name; by the first letter, descending, by
   * default. Stable.
   */
  compareTeamNames?: ((a: string, b: string) => number) | undefined;
}

export function MmrHistorySection({
  prefix,
  keys,
  teams,
  enabled = true,
  teamsStatus = LOADING_STATUS.COMPLETE,
  teamNameHeader,
  size,
  fullscreenTargetId,
  id,
  queueSelect,
  renderTeamName,
  compareTeamNames,
}: MmrHistorySectionProps) {
  const state = useMmrHistory(keys, teams, enabled);
  const statusOf = (status: LoadingStatus) =>
    teamsStatus === LOADING_STATUS.IN_PROGRESS ||
    teamsStatus === LOADING_STATUS.ERROR
      ? teamsStatus
      : status;
  const historyStatus = statusOf(state.historyStatus);
  const formats = useFormats();
  return (
    <section id={id} className={SIZE_CLASS_NAMES[size]}>
      <h3>
        MMR history <FullscreenToggle targetId={fullscreenTargetId} />
      </h3>
      <div
        id={`${prefix}-history-info-panel`}
        className="mmr-history-info-panel flex-col-adaptive adaptive-border-color-splitter"
      >
        <div id={`${prefix}-history-ctl`} className="mmr-history-ctl">
          <div className="mmr-history-filter-container">
            <div id={`${prefix}-history-filters`}>
              {state.history !== null &&
                createFilterText(state.history, formats)}
            </div>
            <div id={`${prefix}-history-games-avg-mmr`} />
          </div>
          <MmrHistoryForm
            prefix={prefix}
            keys={keys}
            queueSelect={queueSelect}
          />
        </div>
        <MmrSummaryTables
          prefix={prefix}
          teamNameHeader={teamNameHeader}
          status={statusOf(state.summaryStatus)}
          summary={state.summary}
          renderTeamName={renderTeamName}
        />
      </div>
      <div className="mmr-history-chart position-relative">
        {state.history !== null && (
          <FloatingLoadingIndicator status={historyStatus} />
        )}
        <MmrHistoryChart
          prefix={prefix}
          keys={keys}
          teamNameHeader={teamNameHeader}
          history={state.history}
          status={state.historyStatus}
          complete={state.complete}
          onHoverPoint={state.hoverPoint}
          renderTeamName={renderTeamName}
          compareTeamNames={compareTeamNames}
        />
      </div>
      <div
        id={`${prefix}-history-loading`}
        className={`mmr-history-loading container-loading ${historyStatus.className}`}
      >
        {state.history === null && <LoadingIndicator status={historyStatus} />}
      </div>
    </section>
  );
}

/** "(1V1, from - to, 10 entries)". */
function createFilterText(history: ShownHistory, formats: Formats): string {
  const parts: string[] = [];
  const { queue } = history.teams;
  if (queue !== undefined) parts.push(queue.name);
  if (history.from !== null && history.to !== null)
    parts.push(
      `${formats.dateTime.format(history.from)} - ${formats.dateTime.format(history.to)}`,
    );
  parts.push(`${String(historyEntryCount(history.histories))} entries`);
  return `(${parts.join(", ")})`;
}
