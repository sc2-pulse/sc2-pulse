import { describe, expect, it } from "vitest";
import type {
  LadderEvidence,
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../core/queries/reports";
import {
  unreviewedEvidenceCount,
  unreviewedReports,
  withEvidenceVotes,
} from "./model";

const MODERATOR_ID = 9;

function vote(evidenceId: number, voterAccountId: number): LadderEvidenceVote {
  return {
    vote: {
      evidenceId,
      evidenceCreated: "2020-01-01T00:00:00Z",
      voterAccountId,
      vote: true,
      updated: "2020-01-02T00:00:00Z",
    },
  };
}

function evidence(id: number, voterIds: readonly number[]): LadderEvidence {
  return {
    evidence: {
      id,
      playerCharacterReportId: 1,
      description: "",
      archived: false,
      created: "2020-01-01T00:00:00Z",
      statusChangeDateTime: "2020-01-01T00:00:00Z",
    },
    votes: voterIds.map((voterId) => vote(id, voterId)),
  };
}

function report(
  id: number,
  ...evidenceList: LadderEvidence[]
): LadderPlayerCharacterReport {
  return {
    member: {
      character: {
        id: 7,
        accountId: 3,
        battlenetId: 11,
        realm: 2,
        region: "EU",
        name: "Serral#123",
      },
      account: { id: 3, partition: "GLOBAL", battleTag: "Serral#456" },
    },
    report: {
      id,
      playerCharacterId: 7,
      type: "CHEATER",
      status: null,
      restrictions: false,
      archived: false,
      statusChangeDateTime: "2020-01-01T00:00:00Z",
    },
    evidence: evidenceList,
  };
}

describe("withEvidenceVotes", () => {
  it("replaces the votes of the voted evidence only", () => {
    const reports = [report(1, evidence(1, []), evidence(2, []))];
    const votes = [vote(2, MODERATOR_ID)];

    const updated = withEvidenceVotes(reports, votes);

    expect(updated[0]?.evidence.map((e) => e.votes)).toEqual([[], votes]);
  });
});

describe("unreviewed evidence", () => {
  // Report 1: reviewed by the moderator and not; report 2: reviewed only.
  const reports = [
    report(1, evidence(1, [MODERATOR_ID, 4]), evidence(2, [4])),
    report(2, evidence(3, [MODERATOR_ID])),
  ];

  it("keeps the evidence without the account's vote, and its reports", () => {
    const unreviewed = unreviewedReports(reports, MODERATOR_ID);

    expect(
      unreviewed.map((r) => [
        r.report.id,
        r.evidence.map((e) => e.evidence.id),
      ]),
    ).toEqual([[1, [2]]]);
  });

  it("counts the evidence without the account's vote", () => {
    expect(unreviewedEvidenceCount(reports, MODERATOR_ID)).toBe(1);
    expect(unreviewedEvidenceCount(reports, 4)).toBe(1);
    expect(unreviewedEvidenceCount(reports, 5)).toBe(3);
  });
});
