import { useQueryClient } from "@tanstack/react-query";
import type { RunRequest } from "../../../core/services/requests";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { loadedData, queryReloadStatus } from "../../../ui/queryStatus";
import { useSettingState } from "../../../ui/settings";
import { useRequestMutation } from "../../../ui/useRequestMutation";
import { voteOnReport } from "../votes";
import { ReportList } from "./ReportList";
import { useAllReports } from "./useAllReports";

export interface AllReportsProps {
  runRequest: RunRequest;
}

/**
 * The moderators' reports tab (legacy `#all-character-reports`): every report
 * or the evidence the moderator hasn't voted on ("Only unreviewed", applied by
 * Refresh), loaded with the page.
 */
export function AllReports({ runRequest }: AllReportsProps) {
  const client = useApiClient();
  const queryClient = useQueryClient();
  const query = useAllReports();
  const reports = loadedData(query);
  const status = queryReloadStatus(query);
  const [onlyUnreviewed, setOnlyUnreviewed] = useSettingState(
    CHARACTER_REPORT_ONLY_UNREVIEWED,
  );
  const vote = useRequestMutation(runRequest, {
    mutationFn: (cast: {
      readonly evidenceId: number;
      readonly vote: boolean;
    }) => voteOnReport(client, queryClient, cast.evidenceId, cast.vote),
  });
  return (
    <>
      <form
        id="load-all-character-reports"
        onSubmit={(event) => {
          event.preventDefault();
          void query.refetch();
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
      <div className="position-relative">
        {reports === undefined ? (
          <LoadingIndicator status={status} />
        ) : (
          <FloatingLoadingIndicator status={status} />
        )}
        <ReportList
          reports={reports ?? []}
          onVote={(evidenceId, isFor) => vote.run({ evidenceId, vote: isFor })}
        />
      </div>
    </>
  );
}
