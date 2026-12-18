import { useEffect } from "react";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../../core/settings/keys";
import { useSettingState } from "../../../ui/settings";
import type { ReportsController } from "../controller";
import { ReportList } from "./ReportList";
import { useReportsState } from "./useReportsState";

export interface AllReportsProps {
  controller: ReportsController;
}

/**
 * The moderators' reports tab (legacy `#all-character-reports`): every report
 * or the evidence the moderator hasn't voted on ("Only unreviewed", applied by
 * Refresh), loaded with the page.
 */
export function AllReports({ controller }: AllReportsProps) {
  const { reports } = useReportsState(controller);
  const [onlyUnreviewed, setOnlyUnreviewed] = useSettingState(
    CHARACTER_REPORT_ONLY_UNREVIEWED,
  );
  useEffect(() => {
    void controller.start();
  }, [controller]);
  return (
    <>
      <form
        id="load-all-character-reports"
        onSubmit={(event) => {
          event.preventDefault();
          void controller.load(onlyUnreviewed);
        }}
      >
        <div>
          <div className="form-check form-check-inline mb-3">
            <input
              id="character-report-only-unreviewed"
              className="form-check-input"
              type="checkbox"
              name="only-unreviewed"
              checked={onlyUnreviewed}
              onChange={(event) => {
                setOnlyUnreviewed(event.target.checked);
              }}
            />
            <label
              htmlFor="character-report-only-unreviewed"
              className="form-check-label"
            >
              Only unreviewed
            </label>
          </div>
        </div>
        <button type="submit" className="btn btn-primary mb-3">
          Refresh
        </button>
      </form>
      <ReportList reports={reports} onVote={controller.vote} />
    </>
  );
}
