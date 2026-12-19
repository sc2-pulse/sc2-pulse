import { useSyncExternalStore } from "react";
import { scrollIntoViewById } from "../../../core/browser/legacyDom";
import { paginationButtons } from "../../../core/domain/pagination";
import { classNames } from "../../../ui/classNames";
import { Pagination } from "../../../ui/Pagination";
import { TeamTable } from "../../team";
import type { LadderController } from "../controller";
import { LadderForm } from "./LadderForm";

/** The section the ladder form's results and the pagination scroll to. */
export const LADDER_RESULTS_ID = "generated-info-all";

export interface LadderControllerProps {
  controller: LadderController;
}

// Legacy `#form-ladder` (the stats section's filters).
export function LadderFilters({ controller }: LadderControllerProps) {
  const filter = useSyncExternalStore(
    controller.subscribe,
    controller.getFormFilter,
    controller.getFormFilter,
  );
  return (
    <LadderForm
      idPrefix="form-ladder"
      label="Ladder filters"
      filter={filter}
      onSubmit={(fields) => {
        void controller.showForm(fields).then(() => {
          scrollIntoViewById(LADDER_RESULTS_ID);
        });
      }}
    />
  );
}

// Legacy `#ladder-top` tab pane: the ladder page between two paginations.
export function LadderTab({ controller }: LadderControllerProps) {
  const shown = useSyncExternalStore(
    controller.subscribe,
    controller.getShown,
    controller.getShown,
  );
  const buttons =
    shown === null
      ? []
      : paginationButtons(
          shown.navigation,
          shown.meta.page,
          shown.meta.isLastPage,
        );
  // Hidden without teams, like legacy `Pagination.update`.
  const paginationClassName = classNames(
    "pagination-ladder",
    (shown === null || shown.teams.length === 0) && "d-none",
  );
  const pagination = (position: string) => (
    <Pagination
      label={`Ladder navigation ${position}`}
      className={paginationClassName}
      anchor={`#${LADDER_RESULTS_ID}`}
      buttons={buttons}
      onNavigate={(button) => {
        void controller.showPage(button.params).then(() => {
          scrollIntoViewById(LADDER_RESULTS_ID);
        });
      }}
    />
  );
  return (
    <>
      <h3>MMR Ladder</h3>
      {pagination("top")}
      <TeamTable
        containerId="ladder-table-container"
        id="ladder"
        teams={shown?.teams ?? []}
        loadedAt={shown?.loadedAt ?? 0}
        rankTopPercentage="none"
      />
      {pagination("bottom")}
    </>
  );
}
