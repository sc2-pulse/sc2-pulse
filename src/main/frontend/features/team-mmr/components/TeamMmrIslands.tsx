import { useSyncExternalStore } from "react";
import { teamsRegion } from "../../../core/domain/teams";
import { TEAM_MMR_HISTORY } from "../../../core/settings/keys";
import { MmrHistorySection } from "../../mmr-history";
import { TeamTable } from "../../team";
import type { TeamMmrController, TeamMmrShown } from "../controller";

function useTeamMmrShown(controller: TeamMmrController): TeamMmrShown | null {
  return useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
}

export interface TeamMmrIslandProps {
  controller: TeamMmrController;
}

// The "History" tab pane of `fragments/main-section :: team-mmr`.
export function TeamMmrHistory({ controller }: TeamMmrIslandProps) {
  const shown = useTeamMmrShown(controller);
  return (
    <MmrHistorySection
      prefix="team-mmr"
      keys={TEAM_MMR_HISTORY}
      controller={controller.mmrHistory}
      teamNameHeader="Team"
      size="l"
      region={teamsRegion(shown?.teams ?? [])}
      fullscreenTargetId="team-mmr-history"
    />
  );
}

// The "Teams" tab pane of `fragments/main-section :: team-mmr`.
export function TeamMmrTeams({ controller }: TeamMmrIslandProps) {
  const shown = useTeamMmrShown(controller);
  return (
    <>
      <h3>Teams</h3>
      <TeamTable
        containerId="team-mmr-teams-table-container"
        id="team-mmr-teams-table"
        teams={shown?.teams ?? []}
        loadedAt={shown?.loadedAt ?? 0}
        showFormat
      />
    </>
  );
}
