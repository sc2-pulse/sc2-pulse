import { teamsRegion } from "../../../core/domain/teams";
import { TEAM_MMR_HISTORY } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  MmrHistorySection,
  type MmrHistoryController,
} from "../../mmr-history";
import { TeamTable } from "../../team";
import { teamMmrUrlQuery } from "../urlQuery";

export interface TeamMmrTeamsProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
}

export interface TeamMmrHistoryProps extends TeamMmrTeamsProps {
  /** Shows the URL's teams; the route's loader loads them. */
  mmrHistory: MmrHistoryController;
}

function useTeams(search: string) {
  const client = useApiClient();
  return useUrlQuery(() =>
    teamMmrUrlQuery(client, new URLSearchParams(search)),
  );
}

// The "History" tab (legacy `fragments/main-section :: team-mmr`).
export function TeamMmrHistory({ search, mmrHistory }: TeamMmrHistoryProps) {
  const { data: shown, status } = useTeams(search);
  return (
    <MmrHistorySection
      prefix="team-mmr"
      keys={TEAM_MMR_HISTORY}
      controller={mmrHistory}
      teamsStatus={status}
      teamNameHeader="Team"
      size="l"
      region={teamsRegion(shown?.teams ?? [])}
      fullscreenTargetId="team-mmr-history"
    />
  );
}

// The "Teams" tab.
export function TeamMmrTeams({ search }: TeamMmrTeamsProps) {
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
