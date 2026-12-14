import { useCallback, useState, useSyncExternalStore } from "react";
import type { MmrHistorySettings } from "../../../core/settings/keys";
import { FullscreenToggle } from "../../../ui/FullscreenToggle";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useFormats } from "../../../ui/formats";
import type { Formats } from "../../../core/domain/format";
import type {
  LoadedHistory,
  MmrHistoryController,
  MmrHistoryParameters,
} from "../controller";
import { historyEntryCount } from "../model/history";
import { MmrHistoryChart } from "./MmrHistoryChart";
import { MmrHistoryForm } from "./MmrHistoryForm";
import { MmrSummaryTables } from "./MmrSummaryTables";

export interface MmrHistorySectionProps {
  /** Element ids and setting keys derive from it ("team-mmr"). */
  prefix: string;
  keys: MmrHistorySettings;
  controller: MmrHistoryController;
  /** "Team"; the character tab names races. */
  teamNameHeader: string;
  /** Legacy `mmr-history-s` (side panel) or `mmr-history-l` (stacked). */
  size: "s" | "l";
  /** Region of the season and patch marks. */
  region: string;
  /** Id of the element the fullscreen toggle enlarges. */
  fullscreenTargetId: string;
}

// Legacy `fragments/section :: mmr-history` with MmrHistory.js.
export function MmrHistorySection({
  prefix,
  keys,
  controller,
  teamNameHeader,
  size,
  region,
  fullscreenTargetId,
}: MmrHistorySectionProps) {
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );
  const names = state.parameters?.queueData.teamNames;
  // The controller fails loads with unnamed teams; the uid is never shown.
  const teamName = useCallback(
    (legacyUid: string) => names?.get(legacyUid) ?? legacyUid,
    [names],
  );
  const formats = useFormats();
  // Legacy kept the last shown history's text while reloading.
  const [filterText, setFilterText] = useState("");
  const currentFilterText =
    state.history === null || state.parameters === null
      ? null
      : createFilterText(state.parameters, state.history, formats);
  if (currentFilterText !== null && currentFilterText !== filterText)
    setFilterText(currentFilterText);
  return (
    <section className={`mmr-history mmr-history-${size}`}>
      <h3>
        MMR history <FullscreenToggle targetId={fullscreenTargetId} />
      </h3>
      <div
        id={`${prefix}-history-all-loading`}
        className={`mmr-history-all-loading container-loading ${state.allStatus.className}`}
      />
      <div
        id={`${prefix}-history-info-panel`}
        className="mmr-history-info-panel flex-col-adaptive adaptive-border-color-splitter"
      >
        <div id={`${prefix}-history-ctl`} className="mmr-history-ctl">
          <div className="mmr-history-filter-container">
            <div id={`${prefix}-history-filters`}>{filterText}</div>
            <div id={`${prefix}-history-games-avg-mmr`} />
          </div>
          <MmrHistoryForm prefix={prefix} keys={keys} />
        </div>
        <MmrSummaryTables
          prefix={prefix}
          teamNameHeader={teamNameHeader}
          status={state.summaryStatus}
          rows={state.summary}
          teamName={teamName}
        />
      </div>
      <MmrHistoryChart
        prefix={prefix}
        keys={keys}
        teamNameHeader={teamNameHeader}
        history={state.history}
        parameters={state.parameters}
        complete={state.complete}
        patches={state.patches}
        teamName={teamName}
        region={region}
        onHoverPoint={controller.hoverPoint}
      />
      <div
        id={`${prefix}-history-loading`}
        className={`mmr-history-loading container-loading ${state.historyStatus.className}`}
      >
        <LoadingIndicator status={state.historyStatus} />
      </div>
    </section>
  );
}

/** Legacy `createFilterText`: "(1V1, from - to, 10 entries)". */
function createFilterText(
  parameters: MmrHistoryParameters,
  history: LoadedHistory,
  formats: Formats,
): string {
  const parts: string[] = [];
  if (parameters.queueData.queue !== undefined)
    parts.push(parameters.queueData.queue.name);
  if (parameters.from !== null && parameters.to !== null)
    parts.push(
      `${formats.dateTime.format(parameters.from)} - ${formats.dateTime.format(parameters.to)}`,
    );
  parts.push(`${String(historyEntryCount(history.shown))} entries`);
  return `(${parts.join(", ")})`;
}
