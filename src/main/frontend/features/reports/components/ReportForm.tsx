import { useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { isReportType, type ReportType } from "../../../core/queries/reports";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import type { ReportsController } from "../controller";

// The types anyone can report, in the backend's order; the first is selected.
const REPORT_TYPES = SERVER_CONSTANTS.publicReportTypes.flatMap((type) =>
  isReportType(type.name) ? [{ ...type, name: type.name }] : [],
);
// Legacy `#report-character-evidence` minimum, a client-side rule only.
const EVIDENCE_MIN_LENGTH = 10;

// The legacy modal focuses its `[autofocus]` element when it is shown
// (`ElementUtil.autofocus`); React's `autoFocus` would focus it once, hidden.
// REMOVE WHEN: Phase 6 (router takeover: React modals).
function markLegacyAutofocus(element: HTMLElement | null): void {
  element?.setAttribute("autofocus", "");
}

export interface ReportFormProps {
  controller: ReportsController;
}

/**
 * The report form of the legacy modal `#report-character-modal` (legacy
 * `#report-character-form`): reports the shown character.
 */
export function ReportForm({ controller }: ReportFormProps) {
  const { playerComplaintPolicyLink } = useRuntimeConfig();
  const [type, setType] = useState<ReportType | undefined>(
    REPORT_TYPES[0]?.name,
  );
  const [evidence, setEvidence] = useState("");
  return (
    <form
      id="report-character-form"
      className="px-4 py-3"
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        if (type !== undefined) void controller.report({ type, evidence });
      }}
    >
      <div className="form-group">
        <label htmlFor="report-character-type">Report type</label>
        <select
          id="report-character-type"
          className="form-control text-center"
          name="type"
          required
          value={type}
          onChange={(event) => {
            const { value } = event.target;
            if (isReportType(value)) setType(value);
          }}
        >
          {REPORT_TYPES.map(({ name, description }) => (
            <option key={name} value={name}>
              {description}
            </option>
          ))}
        </select>
      </div>
      <div className="form-group">
        <label htmlFor="report-character-evidence">
          <span className="d-block mb-2">Evidence.</span>
          <span className="d-block mb-2">
            {"Upload your replay to "}
            <a href="https://drop.sc/" target="_blank" rel="noopener">
              drop.sc
            </a>
            {
              " and include the drop.sc link in the evidence if it's relevant. We don't have access to your replays, so we can't validate your report without it."
            }
          </span>
          {/* Not without a configured policy. */}
          {playerComplaintPolicyLink !== null && (
            <span className="d-block mb-2">
              <strong className="text-danger">
                {"Please read the "}
                <a
                  href={playerComplaintPolicyLink}
                  rel="noopener"
                  target="_blank"
                >
                  player complaint policy
                </a>
                {" before reporting a player. Invalid reports will be removed."}
              </strong>
            </span>
          )}
        </label>
        <textarea
          id="report-character-evidence"
          className="form-control text-left readable"
          name="evidence"
          maxLength={SERVER_CONSTANTS.evidenceMaxLength}
          minLength={EVIDENCE_MIN_LENGTH}
          required
          ref={markLegacyAutofocus}
          value={evidence}
          onChange={(event) => {
            setEvidence(event.target.value);
          }}
        />
      </div>
      <button type="submit" className="btn btn-primary">
        Report
      </button>
    </form>
  );
}
