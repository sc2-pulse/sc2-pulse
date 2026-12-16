import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { TEAM_FORMAT } from "../../../core/domain/enums";
import { NO_GROUP_IDS } from "../../../core/domain/group";
import { TEAM_FORMAT_NAMES } from "../../../core/domain/teams";
import { groupTeamsQuery } from "../../../core/queries/teams";
import { GROUP_TEAMS_QUEUE } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { perOpen, queryLoadingStatus } from "../../../ui/queryStatus";
import { useSettingState } from "../../../ui/settings";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import { TeamTable } from "../../team";
import type { GroupController } from "../controller";
import { useGroupState } from "./useGroupState";

export interface GroupTeamsTabProps {
  controller: GroupController;
}

/**
 * The "Teams" tab pane `#group-teams` (legacy `GroupUtil.updateGroupTeams`):
 * the group's teams of a queue and season, loaded when the tab is shown and
 * again for another queue or season.
 */
export function GroupTeamsTab({ controller }: GroupTeamsTabProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useGroupState(controller);
  const client = useApiClient();
  const [queue, setQueue] = useSettingState(GROUP_TEAMS_QUEUE);
  const seasons = useSeasonOptions();
  // Legacy kept the selected season for other groups.
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const season = selectedSeason ?? seasons[0]?.id ?? null;
  const teams = useQuery({
    ...perOpen(
      groupTeamsQuery(
        client,
        shown?.ids ?? NO_GROUP_IDS,
        queue,
        Number(season),
      ),
      shown?.openId ?? 0,
    ),
    enabled: active && shown !== null && season !== null,
  });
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
                setSelectedSeason(event.target.value);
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
      <TeamTable
        containerId="group-teams-table-container"
        id="group-teams-table"
        className="table-team teams table-selectable-row"
        teams={teams.data ?? []}
        loadedAt={teams.dataUpdatedAt}
      />
      <LoadingIndicator status={queryLoadingStatus(teams)} />
    </>
  );
}
