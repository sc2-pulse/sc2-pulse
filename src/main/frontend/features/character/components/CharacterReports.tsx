import { classNames } from "../../../ui/classNames";
import { Collapse } from "../../../ui/Collapse";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { ReportList } from "../../reports";
import type { CharacterActions } from "../actions";
import type { ShownReports } from "./useCharacterReports";

export interface CharacterReportsProps extends ShownReports {
  /** Toggled by the title's report flag. */
  expanded: boolean;
  onVote: CharacterActions["vote"];
}

/**
 * Legacy `#character-reports`: reports of the character and its linked
 * characters, collapsed until the title's report flag expands them; hidden
 * without reports.
 */
export function CharacterReports({
  reports,
  status,
  expanded,
  onVote,
}: CharacterReportsProps) {
  return (
    // Bootstrap's collapse transition, like the legacy `data-toggle` flag.
    <Collapse
      as="section"
      id="character-reports"
      open={expanded}
      className={classNames(
        reports.length === 0 && "d-none",
        "mb-3 container-loading",
        status.className,
      )}
    >
      <h3>Reports</h3>
      <ReportList reports={reports} onVote={onVote} />
      <LoadingIndicator status={status} />
    </Collapse>
  );
}
