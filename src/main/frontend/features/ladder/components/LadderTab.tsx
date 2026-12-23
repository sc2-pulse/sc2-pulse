import { paginationButtons } from "../../../core/domain/pagination";
import type { LadderFilter } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import { classNames } from "../../../ui/classNames";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { Pagination } from "../../../ui/Pagination";
import { useUrlForm } from "../../../ui/useUrlForm";
import { useUrlQuery } from "../../../ui/useUrlQuery";
import { TeamTable } from "../../team";
import { parseLadderFilter } from "../filter";
import { ladderUrlParams } from "../model";
import { LADDER_PATH, ladderUrlQuery } from "../urlQuery";
import { LadderForm } from "./LadderForm";

/** The section the ladder form's results and the pagination scroll to. */
export const LADDER_RESULTS_ID = "generated-info-all";

export interface LadderFiltersProps {
  /** The filter of the route's URL; null for the defaults. */
  filter: LadderFilter | null;
  onSubmit: (filter: LadderFilter) => void;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
}

// Legacy `#form-ladder` (the stats section's filters).
export function LadderFilters({
  filter,
  onSubmit,
  showError,
}: LadderFiltersProps) {
  return (
    <LadderForm
      idPrefix="form-ladder"
      label="Ladder filters"
      filter={filter}
      onSubmit={(fields) => {
        let submitted: LadderFilter;
        try {
          submitted = parseLadderFilter(fields);
        } catch (error) {
          showError(error);
          return;
        }
        onSubmit(submitted);
      }}
    />
  );
}

export interface LadderTabProps {
  /** The query of the ladder route's URL (its last one while hidden). */
  search: string;
}

// Legacy `#ladder-top` tab pane: the ladder page between two paginations. The
// route's loader requests the URL's page; the pagination changes the URL.
export function LadderTab({ search }: LadderTabProps) {
  const client = useApiClient();
  const form = useUrlForm(LADDER_PATH);
  const { data: shown, status } = useUrlQuery(() =>
    ladderUrlQuery(client, new URLSearchParams(search)),
  );
  const { params, teams = [], navigation, meta, loadedAt = 0 } = shown ?? {};
  // Hidden for ladders without teams. A page after the last one has no teams
  // either: its First button leads back.
  const isPaged =
    teams.length > 0 ||
    params?.cursor.before !== undefined ||
    params?.cursor.after !== undefined;
  const pagination = (position: string) => (
    <Pagination
      label={`Ladder navigation ${position}`}
      className={classNames("pagination-ladder", !isPaged && "d-none")}
      anchor={`#${LADDER_RESULTS_ID}`}
      buttons={
        navigation === undefined || meta === undefined
          ? []
          : paginationButtons(navigation, meta.page, meta.isLastPage)
      }
      onNavigate={(button) => {
        if (params !== undefined)
          form.showPage(ladderUrlParams({ ...params, cursor: button.params }));
      }}
    />
  );
  return (
    <>
      <h3>MMR Ladder</h3>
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
        {pagination("top")}
        {/* The table is hidden until a page is loaded. */}
        <TeamTable
          containerId="ladder-table-container"
          id="ladder"
          className={shown === undefined ? "d-none" : undefined}
          teams={teams}
          loadedAt={loadedAt}
          rankTopPercentage="none"
        />
        {pagination("bottom")}
      </div>
    </>
  );
}
