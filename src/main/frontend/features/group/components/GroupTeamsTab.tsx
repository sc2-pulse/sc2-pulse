import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { TEAM_FORMAT } from "../../../core/domain/enums";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import { TEAM_FORMAT_NAMES } from "../../../core/domain/teams";
import { groupTeamsQuery } from "../../../core/queries/teams";
import { GROUP_TEAMS_QUEUE } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { loadedSince, queryReloadStatus } from "../../../ui/queryStatus";
import { useSettingState } from "../../../ui/settings";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import { useShownWhileLoading } from "../../../ui/useShownWhileLoading";
import { TeamTable } from "../../team";
import type { GroupTabProps } from "./tabProps";

export interface GroupTeamsTabProps extends GroupTabProps {
  /** The selected season's id; null: the current one. */
  selectedSeason: string | null;
  onSelectSeason: (season: string) => void;
}

/**
 * The "Teams" tab pane `#group-teams` (legacy `GroupUtil.updateGroupTeams`):
 * the group's teams of a queue and season, loaded when the tab is shown and
 * again for another queue or season; the shown teams stay until then.
 */
export function GroupTeamsTab({
  ids,
  status: groupStatus,
  openedAt,
  selectedSeason,
  onSelectSeason,
}: GroupTeamsTabProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(ref);
  const client = useApiClient();
  const [queue, setQueue] = useSettingState(GROUP_TEAMS_QUEUE);
  const seasons = useSeasonOptions();
  const season = selectedSeason ?? seasons[0]?.id ?? null;
  const query = useQuery({
    ...loadedSince(
      groupTeamsQuery(client, ids ?? NO_GROUP_IDS, queue, Number(season)),
      openedAt,
    ),
    enabled: active && ids !== undefined && season !== null,
  });
  const status = ids === undefined ? groupStatus : queryReloadStatus(query);
  const { data: teams, dataUpdatedAt: loadedAt } = query;
  const loaded = useMemo(
    () => (teams === undefined ? null : { teams, loadedAt }),
    [teams, loadedAt],
  );
  const shown = useShownWhileLoading(loaded, status);
  return (
    <>
      <header ref={ref}>
        <h3>Teams</h3>
        <form
          id="group-teams-form"
          className="d-flex form-flex flex-wrap-gap row-gap-1-5 justify-content-center mb-3"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <div className="form-group">
            <label htmlFor="group-teams-queue">Mode</label>
            <select
              className="form-control"
              id="group-teams-queue"
              name="queue"
              required
              value={queue}
              onChange={(event) => {
                const parsed = GROUP_TEAMS_QUEUE.codec.parse(
                  event.target.value,
                );
                if (parsed !== undefined) setQueue(parsed);
              }}
            >
              {Object.values(TEAM_FORMAT).map((format) => (
                <option key={format.fullName} value={format.fullName}>
                  {TEAM_FORMAT_NAMES[format.fullName]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="group-teams-season">Season</label>
            <select
              className="form-control"
              id="group-teams-season"
              name="season"
              required
              value={season ?? ""}
              onChange={(event) => {
                onSelectSeason(event.target.value);
              }}
            >
              {seasons.map((option) => (
                <option key={option.id} value={option.id} label={option.name}>
                  {option.name}
                </option>
              ))}
            </select>
          </div>
        </form>
      </header>
      <div className="position-relative">
        {shown !== null && <FloatingLoadingIndicator status={status} />}
        <TeamTable
          containerId="group-teams-table-container"
          id="group-teams-table"
          className="table-team teams table-selectable-row"
          teams={shown?.teams ?? []}
          loadedAt={shown?.loadedAt ?? 0}
        />
      </div>
      {shown === null && <LoadingIndicator status={status} />}
    </>
  );
}
