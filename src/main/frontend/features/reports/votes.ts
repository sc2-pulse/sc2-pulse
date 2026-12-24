import type { QueryClient } from "@tanstack/query-core";
import type { ApiClient } from "../../core/api/client";
import {
  CHARACTER_REPORTS_RESOURCE,
  voteOnEvidence,
  type LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import { withEvidenceVotes } from "./model";

/**
 * A moderator's vote on an evidence; every loaded list of reports (the
 * character view's, the reports tab's) gets the evidence's new votes.
 */
export async function voteOnReport(
  client: ApiClient,
  queryClient: QueryClient,
  evidenceId: number,
  vote: boolean,
): Promise<void> {
  const votes = await voteOnEvidence(client, evidenceId, vote);
  queryClient.setQueriesData<readonly LadderPlayerCharacterReport[]>(
    { queryKey: [CHARACTER_REPORTS_RESOURCE] },
    (reports) =>
      reports === undefined ? undefined : withEvidenceVotes(reports, votes),
  );
}
