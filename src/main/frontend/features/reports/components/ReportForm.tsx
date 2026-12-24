import { useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import type { ApiClient } from "../../../core/api/client";
import { ApiError } from "../../../core/api/errors";
import {
  isReportType,
  reportCharacter,
  type NewReport,
  type ReportType,
} from "../../../core/queries/reports";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { markAutofocus } from "../../../ui/autofocus";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useRequestMutation } from "../../../ui/useRequestMutation";

// The types anyone can report, in the backend's order; the first is selected.
const REPORT_TYPES = SERVER_CONSTANTS.publicReportTypes.flatMap((type) =>
  isReportType(type.name) ? [{ ...type, name: type.name }] : [],
);
// Legacy `#report-character-evidence` minimum, a client-side rule only.
const EVIDENCE_MIN_LENGTH = 10;
// Legacy `CharacterUtil.reportCharacter` texts of the report caps.
const REPORT_CAP_MESSAGES: ReadonlyMap<number, string> = new Map([
  [429, "Daily report cap reached"],
  [409, "Confirmed evidence per report cap reached"],
]);

export interface ReportFormProps {
  /** The character to report, null if none is shown. */
  shownCharacterId: () => number | null;
  runRequest: RunRequest;
  onReported: () => void;
}

/** Sends the report; names the cap if one is reached. */
async function sendReport(client: ApiClient, report: NewReport): Promise<void> {
  try {
    await reportCharacter(client, report);
  } catch (error) {
    const capMessage =
      error instanceof ApiError
        ? REPORT_CAP_MESSAGES.get(error.status)
        : undefined;
    if (capMessage === undefined || !(error instanceof Error)) throw error;
    throw new Error(`${error.message} ${capMessage}`, { cause: error });
  }
}

/**
 * The report form of the legacy modal `#report-character-modal` (legacy
 * `#report-character-form`): reports the shown character.
 */
export function ReportForm({
  shownCharacterId,
  runRequest,
  onReported,
}: ReportFormProps) {
  const { playerComplaintPolicyLink } = useRuntimeConfig();
  const [type, setType] = useState<ReportType | undefined>(
    REPORT_TYPES[0]?.name,
  );
  const [evidence, setEvidence] = useState("");
  const client = useApiClient();
  const report = useRequestMutation(runRequest, {
    mutationFn: async (form: Pick<NewReport, "type" | "evidence">) => {
      const playerCharacterId = shownCharacterId();
      if (playerCharacterId === null) throw new Error("No character shown");
      await sendReport(client, { playerCharacterId, ...form });
    },
    onSuccess: onReported,
  });
  return (
    <form
      id="report-character-form"
      className="px-4 py-3"
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        if (type !== undefined) void report.run({ type, evidence });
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
          ref={markAutofocus}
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
