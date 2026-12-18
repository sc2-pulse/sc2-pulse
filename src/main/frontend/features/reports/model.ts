import type {
  LadderEvidence,
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";

/** Votes of an evidence for or against it. */
export function evidenceVotes(
  evidence: LadderEvidence,
  vote: boolean,
): readonly LadderEvidenceVote[] {
  return evidence.votes.filter((entry) => entry.vote.vote === vote);
}

/** The reports with an evidence's new votes (legacy `onEvidenceVote`). */
export function withEvidenceVotes(
  reports: readonly LadderPlayerCharacterReport[],
  votes: readonly LadderEvidenceVote[],
): readonly LadderPlayerCharacterReport[] {
  const evidenceId = votes[0]?.vote.evidenceId;
  if (evidenceId === undefined) return reports;
  return reports.map((report) =>
    report.evidence.some((evidence) => evidence.evidence.id === evidenceId)
      ? {
          ...report,
          evidence: report.evidence.map((evidence) =>
            evidence.evidence.id === evidenceId
              ? { ...evidence, votes: [...votes] }
              : evidence,
          ),
        }
      : report,
  );
}

function isReviewedBy(evidence: LadderEvidence, accountId: number): boolean {
  return evidence.votes.some(
    (entry) => entry.vote.voterAccountId === accountId,
  );
}

/**
 * Legacy `CharacterUtil.filterCharacterReports`: the evidence the account
 * hasn't voted on, reports without such evidence left out.
 */
export function unreviewedReports(
  reports: readonly LadderPlayerCharacterReport[],
  accountId: number,
): readonly LadderPlayerCharacterReport[] {
  return reports.flatMap((report) => {
    const evidence = report.evidence.filter(
      (entry) => !isReviewedBy(entry, accountId),
    );
    return evidence.length === 0 ? [] : [{ ...report, evidence }];
  });
}

/** Legacy `Session.updateReportsNotifications`: evidence without the account's vote. */
export function unreviewedEvidenceCount(
  reports: readonly LadderPlayerCharacterReport[],
  accountId: number,
): number {
  return reports
    .flatMap((report) => report.evidence)
    .filter((evidence) => !isReviewedBy(evidence, accountId)).length;
}
