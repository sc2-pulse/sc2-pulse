import { hasRole } from "../../../core/auth/auth";
import type {
  LadderEvidence,
  LadderEvidenceVote,
  LadderPlayerCharacterReport,
} from "../../../core/queries/reports";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import { classNames } from "../../../ui/classNames";
import { Collapse } from "../../../ui/Collapse";
import { useFormats } from "../../../ui/formats";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useMyAccountData } from "../../../ui/myAccount";
import { Popover } from "../../../ui/Popover";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { PlayerLink } from "../../player";
import type { CharacterController } from "../controller";
import { evidenceVotes } from "../model";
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
      <div className="character-reports">
        {reports.map((report) => (
          <Report
            key={report.report.id}
            report={report}
            headerLevel={4}
            onVote={controller.vote}
          />
        ))}
      </div>
      <LoadingIndicator status={status} />
    </Collapse>
  );
}

type Vote = (evidenceId: number, vote: boolean) => Promise<void>;

interface ReportProps {
  report: LadderPlayerCharacterReport;
  headerLevel: 4;
  onVote: Vote;
}

// Legacy `CharacterUtil.createReportElement`.
function Report({ report, headerLevel, onVote }: ReportProps) {
  const Header = `h${String(headerLevel)}` as "h4";
  return (
    <section className="player-character-report text-left mb-5">
      <Header className="header d-flex flex-wrap-gap-05 py-1 mb-3 em-1 font-weight-bold bg-transparent-05 rounded">
        <PlayerLink member={report.member} races={false} />
        {report.additionalMember != null && (
          <PlayerLink member={report.additionalMember} races={false} />
        )}
        <span className="type">{report.report.type}</span>
        <ReportStatus status={report.report.status} />
      </Header>
      <div className="evidence-container d-flex flex-column flex-wrap-gap-1-5">
        {report.evidence.map((evidence) => (
          <Evidence
            key={evidence.evidence.id}
            evidence={evidence}
            onVote={onVote}
          />
        ))}
      </div>
    </section>
  );
}

interface EvidenceProps {
  evidence: LadderEvidence;
  onVote: Vote;
}

// Legacy `CharacterUtil.createEvidenceElement`.
function Evidence({ evidence, onVote }: EvidenceProps) {
  const formats = useFormats();
  const { created } = evidence.evidence;
  return (
    <article
      className="evidence"
      data-report-id={evidence.evidence.playerCharacterReportId}
      data-evidence-id={evidence.evidence.id ?? undefined}
    >
      <h5 className="header em-1 d-flex flex-wrap-gap-05">
        <span className="reporter font-weight-bold">
          {evidence.reporterAccount?.battleTag ?? "Anonymous"}
        </span>
        <time className="reporter text-secondary" dateTime={created}>
          {formats.dateTime.format(parseIsoDateTime(created))}
        </time>
      </h5>
      <p className="content text-break">{evidence.evidence.description}</p>
      <footer className="d-flex flex-wrap-gap">
        <Votes evidence={evidence} vote={true} onVote={onVote} />
        <ReportStatus status={evidence.evidence.status} />
        <Votes evidence={evidence} vote={false} onVote={onVote} />
      </footer>
    </article>
  );
}

// Complete class names (plan §6.9).
const VOTE_CLASSES = {
  true: {
    own: "text-white font-weight-bold bg-success",
    other: "text-success",
  },
  false: { own: "text-white font-weight-bold bg-danger", other: "text-danger" },
} as const;

interface VotesProps {
  evidence: LadderEvidence;
  vote: boolean;
  onVote: Vote;
}

/**
 * Legacy `CharacterUtil.createVotesCell`: the vote count, the signed-in
 * account's own vote highlighted; the voters on hover; moderators vote by
 * clicking it.
 */
function Votes({ evidence, vote, onVote }: VotesProps) {
  const { roles } = useRuntimeConfig();
  const votes = evidenceVotes(evidence, vote);
  const accountId = useMyAccountData()?.account.id;
  const own =
    accountId != null &&
    votes.some((entry) => entry.vote.voterAccountId === accountId);
  const moderator = hasRole(roles, "MODERATOR");
  const evidenceId = evidence.evidence.id;
  const classes = VOTE_CLASSES[vote ? "true" : "false"];
  return (
    <Popover content={<VotersTable votes={votes} />}>
      {(triggerProps) => (
        <span
          {...triggerProps}
          className={classNames(
            "vote d-inline-block px-2 rounded",
            own ? classes.own : classes.other,
          )}
          data-vote={String(vote)}
          {...(moderator && evidenceId != null
            ? {
                role: "button",
                tabIndex: 0,
                onClick: () => {
                  void onVote(evidenceId, vote);
                },
                onKeyDown: (event: { key: string }) => {
                  if (event.key === "Enter") void onVote(evidenceId, vote);
                },
              }
            : {})}
        >
          {votes.length}
        </span>
      )}
    </Popover>
  );
}

// Legacy `CharacterUtil.createDynamicVotersTable`.
function VotersTable({ votes }: { votes: readonly LadderEvidenceVote[] }) {
  const formats = useFormats();
  return (
    <table className="table table-sm table-hover">
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Moderator</th>
        </tr>
      </thead>
      <tbody>
        {votes.map((entry) => (
          <tr key={entry.vote.voterAccountId}>
            <td>
              {formats.dateTime.format(parseIsoDateTime(entry.vote.updated))}
            </td>
            <td>{entry.voterAccount?.battleTag ?? "Anonymous"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Complete class names (plan §6.9), legacy `CharacterUtil.createReportStatus`.
const STATUS_CLASSES = {
  confirmed: "status px-1 rounded text-success border-success",
  denied: "status px-1 rounded text-danger border-danger",
  undecided: "status px-1 rounded text-secondary border-secondary",
} as const;

function ReportStatus({ status }: { status: boolean | null | undefined }) {
  if (status === true)
    return <span className={STATUS_CLASSES.confirmed}>Confirmed</span>;
  if (status === false)
    return <span className={STATUS_CLASSES.denied}>Denied</span>;
  return <span className={STATUS_CLASSES.undecided}>Undecided</span>;
}
