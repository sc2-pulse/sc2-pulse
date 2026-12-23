import { useMemo } from "react";
import { TEAM_SEARCH_SORT } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useSetting } from "../../../ui/settings";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import {
  sortTeams,
  submittedTeamSearch,
  teamSearchOfUrl,
  teamSearchUrlParams,
  type TeamSearchFields,
  type TeamSearchParams,
} from "../model";
import {
  TEAM_SEARCH_PATH,
  teamSearchQuery,
  teamSearchUrlQuery,
} from "../urlQuery";
import { TeamSearchForm } from "./TeamSearchForm";
import { TeamTable } from "./TeamTable";

export interface TeamSearchTabProps {
  /** The query of the route's URL (its last one while hidden). */
  search: string;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
}

/** The search of the URL; null if it's invalid (the loader reports it). */
function urlSearch(search: string): TeamSearchParams | null {
  try {
    return teamSearchOfUrl(new URLSearchParams(search));
  } catch {
    return null;
  }
}

// Legacy `fragments/search :: search` team tab (`#search-team`). The route's
// loader requests the URL's search; a submit only changes the URL.
export function TeamSearchTab({ search, showError }: TeamSearchTabProps) {
  const client = useApiClient();
  const form = useUrlForm(TEAM_SEARCH_PATH);
  const { data: shown, status } = useUrlQuery(() =>
    teamSearchUrlQuery(client, new URLSearchParams(search)),
  );
  // Changing the sort reorders the shown teams, like legacy.
  const sort = useSetting(TEAM_SEARCH_SORT);
  const teams = useMemo(
    () => (shown === undefined ? [] : sortTeams(shown.teams, sort)),
    [shown, sort],
  );

  const submit = (fields: TeamSearchFields) => {
    let params: TeamSearchParams;
    try {
      params = submittedTeamSearch(fields);
    } catch (error) {
      showError(error);
      return;
    }
    form.submit(teamSearchUrlParams(params), teamSearchQuery(client, params));
  };

  return (
    <>
      <header>
        <h2>Team search</h2>
        <p>
          This is a fuzzy search of recently active teams which helps you find
          barcodes you just played against when their battlenet::// profile is
          not available.
        </p>
        <TeamSearchForm search={urlSearch(search)} onSubmit={submit} />
      </header>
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
        {/* The table is hidden until a search is loaded. */}
        <TeamTable
          containerId="team-search-container"
          id="team-search-teams"
          className={shown === undefined ? "d-none" : undefined}
          teams={teams}
          loadedAt={shown?.loadedAt ?? 0}
        />
      </div>
    </>
  );
}
