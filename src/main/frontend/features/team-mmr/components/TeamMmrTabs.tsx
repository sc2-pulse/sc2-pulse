import { useMemo } from "react";
import { teamsRegion } from "../../../core/domain/teams";
import { TEAM_MMR_HISTORY } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import { MmrHistorySection } from "../../mmr-history";
import { TeamTable } from "../../team";
import { teamMmrQueueData, teamMmrUrlQuery } from "../urlQuery";

export interface TeamMmrTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
}

function useTeams(search: string) {
  const client = useApiClient();
  return useUrlQuery(() =>
    teamMmrUrlQuery(client, new URLSearchParams(search)),
  );
}

// The "History" tab (legacy `fragments/main-section :: team-mmr`).
export function TeamMmrHistory({ search }: TeamMmrTabProps) {
  const { data: shown, status } = useTeams(search);
  const legacyUids = shown?.legacyUids;
  const teams = shown?.teams;
  const queueData = useMemo(
    () =>
      legacyUids === undefined || teams === undefined || teams.length === 0
        ? null
        : teamMmrQueueData(legacyUids, teams),
    [legacyUids, teams],
  );
  return (
    <MmrHistorySection
      prefix="team-mmr"
      keys={TEAM_MMR_HISTORY}
      teams={queueData}
      teamsStatus={status}
      teamNameHeader="Team"
      size="l"
      region={teamsRegion(teams ?? [])}
      fullscreenTargetId="team-mmr-history"
    />
  );
}

// The "Teams" tab.
export function TeamMmrTeams({ search }: TeamMmrTabProps) {
  const { data: shown, status } = useTeams(search);
  return (
    <>
      <h3>Teams</h3>
      <div
        className={classNames(
          "container-loading position-relative",
          status.className,
        )}
      >
        {shown === undefined ? (
          <LoadingIndicator status={status} />
        ) : (
          <FloatingLoadingIndicator status={status} />
        )}
        <TeamTable
          containerId="team-mmr-teams-table-container"
          id="team-mmr-teams-table"
          className={shown === undefined ? "d-none" : undefined}
          teams={shown?.teams ?? []}
          loadedAt={shown?.loadedAt ?? 0}
          showFormat
        />
      </div>
    </>
  );
}
