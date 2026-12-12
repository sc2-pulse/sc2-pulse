import { useMemo, useSyncExternalStore } from "react";
import { TEAM_SEARCH_SORT } from "../../../core/settings/keys";
import { useSetting } from "../../../ui/settings";
import type { TeamSearchController } from "../controller";
import { sortTeams } from "../model";
import { TeamSearchForm } from "./TeamSearchForm";
import { TeamTable } from "./TeamTable";

export interface TeamSearchTabProps {
  controller: TeamSearchController;
}

// Legacy `fragments/search :: search` team tab (`#search-team`).
export function TeamSearchTab({ controller }: TeamSearchTabProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  // Changing the sort reorders the shown teams, like legacy.
  const sort = useSetting(TEAM_SEARCH_SORT);
  const teams = useMemo(
    () => (shown === null ? [] : sortTeams(shown.teams, sort)),
    [shown, sort],
  );
  return (
    <>
      <header>
        <h2>Team search</h2>
        <p>
          This is a fuzzy search of recently active teams which helps you find
          barcodes you just played against when their battlenet::// profile is
          not available.
        </p>
        <TeamSearchForm
          onSubmit={(fields) => {
            void controller.showForm(fields);
          }}
        />
      </header>
      {/* The table is hidden until the first search, like legacy. */}
      <TeamTable
        containerId="team-search-container"
        id="team-search-teams"
        className={shown === null ? "d-none" : undefined}
        teams={teams}
        loadedAt={shown?.loadedAt ?? 0}
      />
    </>
  );
}
