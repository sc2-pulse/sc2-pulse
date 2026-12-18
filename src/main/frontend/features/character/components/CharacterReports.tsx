import { classNames } from "../../../ui/classNames";
import { Collapse } from "../../../ui/Collapse";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { ReportList } from "../../reports";
import type { CharacterController } from "../controller";
import { useCharacterState } from "./useCharacterState";

export interface CharacterReportsProps {
  controller: CharacterController;
}

/**
 * Legacy `#character-reports`: reports of the character and its linked
 * characters, collapsed until the title's report flag expands them; hidden
 * without reports.
 */
export function CharacterReports({ controller }: CharacterReportsProps) {
  const state = useCharacterState(controller);
  const { reports, status } = state.reports;
  return (
    // Bootstrap's collapse transition, like the legacy `data-toggle` flag.
    <Collapse
      as="section"
      id="character-reports"
      open={state.reportsExpanded}
      className={classNames(
        reports.length === 0 && "d-none",
        "mb-3 container-loading",
        status.className,
      )}
    >
      <h3>Reports</h3>
      <ReportList reports={reports} onVote={controller.vote} />
      <LoadingIndicator status={status} />
    </Collapse>
  );
}
