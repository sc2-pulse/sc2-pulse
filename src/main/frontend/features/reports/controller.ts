import type { ApiClient } from "../../core/api/client";
import { ApiError } from "../../core/api/errors";
import type { MyAccount } from "../../core/auth/myAccount";
import {
  fetchAllReports,
  reportCharacter,
  voteOnEvidence,
  type LadderEvidenceVote,
  type LadderPlayerCharacterReport,
  type ReportType,
} from "../../core/queries/reports";
import { CHARACTER_REPORT_ONLY_UNREVIEWED } from "../../core/settings/keys";
import type { SettingsStore } from "../../core/settings/settingsStore";
import {
  hideLegacyReportModal,
  showLegacyGenericModal,
} from "../../legacy-bridge/legacyReports";
import { runLegacyRequest } from "../../legacy-bridge/legacyRequests";
import { unreviewedReports, withEvidenceVotes } from "./model";

export interface ReportsState {
  /** The moderators' reports tab (legacy `#all-character-reports`). */
  readonly reports: readonly LadderPlayerCharacterReport[];
}

export interface ReportForm {
  readonly type: ReportType;
  readonly evidence: string;
}

/**
 * Character reports (legacy `CharacterUtil` reports): the moderators' reports
 * tab, moderation votes and the report form of the shown character. Requests
 * run like legacy ones: the loading overlay, the error dialog on failures.
 */
export interface ReportsController {
  readonly getState: () => ReportsState;
  readonly subscribe: (listener: () => void) => () => void;
  /** The reports tab's first load (legacy startup), once. */
  readonly start: () => Promise<void>;
  /** Legacy "Refresh": every report or the unreviewed evidence only. */
  readonly load: (onlyUnreviewed: boolean) => Promise<void>;
  /** A moderator's vote on an evidence. */
  readonly vote: (evidenceId: number, vote: boolean) => Promise<void>;
  /** Votes of an evidence changed elsewhere (the character view). */
  readonly updateEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
  /** Reports the shown character (legacy `#report-character-form`). */
  readonly report: (form: ReportForm) => Promise<void>;
}

export interface ReportsControllerOptions {
  readonly client: ApiClient;
  /** The signed-in account: its votes are its reviews. */
  readonly account: MyAccount;
  readonly settings: SettingsStore;
  /** The character the report form reports, null if none is shown. */
  readonly shownCharacterId: () => number | null;
  /** A vote here changed the evidence's votes (other views show it too). */
  readonly onEvidenceVotes: (votes: readonly LadderEvidenceVote[]) => void;
}

// Legacy `CharacterUtil.reportCharacter` texts of the report caps.
const REPORT_CAP_MESSAGES: ReadonlyMap<number, string> = new Map([
  [429, "Daily report cap reached"],
  [409, "Confirmed evidence per report cap reached"],
]);

export function createReportsController({
  client,
  account,
  settings,
  shownCharacterId,
  onEvidenceVotes,
}: ReportsControllerOptions): ReportsController {
  let state: ReportsState = { reports: [] };
  let started: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  function update(changes: Partial<ReportsState>): void {
    state = { ...state, ...changes };
    for (const listener of listeners) listener();
  }

  // Legacy `CharacterUtil.updateAllCharacterReports`.
  function load(onlyUnreviewed: boolean): Promise<void> {
    return runLegacyRequest(async () => {
      const reports = await fetchAllReports(client);
      const accountId = account.getState().data?.account.id;
      update({
        reports:
          onlyUnreviewed && accountId != null
            ? unreviewedReports(reports, accountId)
            : reports,
      });
    });
  }

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    start: () => {
      started ??= load(settings.get(CHARACTER_REPORT_ONLY_UNREVIEWED));
      return started;
    },
    load,
    vote: (evidenceId, vote) =>
      runLegacyRequest(async () => {
        const votes = await voteOnEvidence(client, evidenceId, vote);
        update({ reports: withEvidenceVotes(state.reports, votes) });
        onEvidenceVotes(votes);
      }),
    updateEvidenceVotes: (votes) => {
      update({ reports: withEvidenceVotes(state.reports, votes) });
    },
    report: ({ type, evidence }) =>
      runLegacyRequest(async () => {
        const playerCharacterId = shownCharacterId();
        if (playerCharacterId === null) throw new Error("No character shown");
        try {
          await reportCharacter(client, { playerCharacterId, type, evidence });
        } catch (error) {
          const capMessage =
            error instanceof ApiError
              ? REPORT_CAP_MESSAGES.get(error.status)
              : undefined;
          if (capMessage === undefined || !(error instanceof Error))
            throw error;
          throw new Error(`${error.message} ${capMessage}`, { cause: error });
        }
        await hideLegacyReportModal();
        await showLegacyGenericModal(
          "Report submitted",
          "Report has been submitted. It will be reviewed by moderators.",
        );
      }),
  };
}
