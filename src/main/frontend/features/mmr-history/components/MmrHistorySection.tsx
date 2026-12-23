import { useCallback, useState, type ReactNode } from "react";
import {
  LOADING_STATUS,
  type LoadingStatus,
  type TeamFormat,
} from "../../../core/domain/enums";
import type { MmrHistorySettings } from "../../../core/settings/keys";
import { FullscreenToggle } from "../../../ui/FullscreenToggle";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useFormats } from "../../../ui/formats";
import type { Formats } from "../../../core/domain/format";
import { historyEntryCount } from "../model/history";
import type { MmrHistories, MmrQueueData } from "../queries";
import { MmrHistoryChart } from "./MmrHistoryChart";
import { MmrHistoryForm, type MmrQueueSelect } from "./MmrHistoryForm";
import { MmrSummaryTables } from "./MmrSummaryTables";
import { useMmrHistory } from "./useMmrHistory";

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
  /** Legacy `mmr-history-s` (side panel) or `mmr-history-l` (stacked). */
  size: "s" | "l";
  /** Region of the season and patch marks. */
  region: string;
  /** Id of the element the fullscreen toggle enlarges. */
  fullscreenTargetId: string;
  /** The section's id (legacy `<prefix>-history`) if it isn't the tab pane's. */
  id?: string | undefined;
  /** The character tab's team format filter, with the best race control. */
  queueSelect?: MmrQueueSelect | undefined;
  /** The summary tables' team names, e.g. race icons; the name by default. */
  renderTeamName?: ((legacyUid: string) => ReactNode) | undefined;
}

// Legacy `fragments/section :: mmr-history` with MmrHistory.js.
export function MmrHistorySection({
  prefix,
  keys,
  teams,
  enabled = true,
  teamsStatus = LOADING_STATUS.COMPLETE,
  teamNameHeader,
  size,
  region,
  fullscreenTargetId,
  id,
  queueSelect,
  renderTeamName,
}: MmrHistorySectionProps) {
  const state = useMmrHistory(keys, teams, enabled);
  const statusOf = (status: LoadingStatus) =>
    teamsStatus === LOADING_STATUS.IN_PROGRESS ||
    teamsStatus === LOADING_STATUS.ERROR
      ? teamsStatus
      : status;
  const historyStatus = statusOf(state.historyStatus);
  const names = teams?.teamNames;
  // Loads with unnamed teams fail; the uid is never shown.
  const teamName = useCallback(
    (legacyUid: string) => names?.get(legacyUid) ?? legacyUid,
    [names],
  );
  const formats = useFormats();
  // Legacy kept the last shown history's text while reloading.
  const [filterText, setFilterText] = useState("");
  const currentFilterText =
    state.history === null
      ? null
      : createFilterText(teams?.queue, state.history, formats);
  if (currentFilterText !== null && currentFilterText !== filterText)
    setFilterText(currentFilterText);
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
            <div id={`${prefix}-history-filters`}>{filterText}</div>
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
          rows={state.summary}
          teamName={teamName}
          renderTeamName={renderTeamName}
        />
      </div>
      <MmrHistoryChart
        prefix={prefix}
        keys={keys}
        teamNameHeader={teamNameHeader}
        history={state.history}
        isLoadStarted={state.historyStatus !== LOADING_STATUS.NONE}
        filters={state.filters}
        complete={state.complete}
        teamName={teamName}
        region={region}
        onHoverPoint={state.hoverPoint}
      />
      <div
        id={`${prefix}-history-loading`}
        className={`mmr-history-loading container-loading ${historyStatus.className}`}
      >
        <LoadingIndicator status={historyStatus} />
      </div>
    </section>
  );
}

/** Legacy `createFilterText`: "(1V1, from - to, 10 entries)". */
function createFilterText(
  queue: TeamFormat | undefined,
  history: MmrHistories,
  formats: Formats,
): string {
  const parts: string[] = [];
  if (queue !== undefined) parts.push(queue.name);
  if (history.from !== null && history.to !== null)
    parts.push(
      `${formats.dateTime.format(history.from)} - ${formats.dateTime.format(history.to)}`,
    );
  parts.push(`${String(historyEntryCount(history.histories))} entries`);
  return `(${parts.join(", ")})`;
}
