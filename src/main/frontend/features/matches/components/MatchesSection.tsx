import type { ReactNode } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import type { LadderMatch } from "../../../core/queries/matches";
import type { Setting } from "../../../core/settings/setting";
import { useSettingState } from "../../../ui/settings";
import type { IsMainParticipant } from "../model";
import { MatchTable } from "./MatchTable";

export interface MatchesSectionProps {
  /** Legacy id suffix, e.g. "-vod": `#matches-vod`, `#matches-form-vod`. */
  suffix: string;
  matches: readonly LadderMatch[];
  isMainParticipant: IsMainParticipant;
  /** The "Link with MMR history" checkbox (`matches-historical-mmr<suffix>`). */
  historicalSetting: Setting<boolean>;
  /** After the table, e.g. the VOD search's "More matches". */
  footer?: ReactNode;
}

// Legacy `fragments/section :: matches` without the type select. Legacy's
// "More matches" button (`loadMoreCtl`) was the VOD search's only.
export function MatchesSection({
  suffix,
  matches,
  isMainParticipant,
  historicalSetting,
  footer,
}: MatchesSectionProps) {
  const [historical, setHistorical] = useSettingState(historicalSetting);
  return (
    <div>
      <h3>Recent ladder matches</h3>
      <div>
        <p className="text-warning font-weight-bold">
          This feature is done on the best effort basis. Some matches may be
          missing/invalid. 1v1 matches are prioritized, other modes may be less
          precise. Match history length is ~
          <span>{SERVER_CONSTANTS.matchUpdatedTtlDays}</span> days (up to{" "}
          <span>{SERVER_CONSTANTS.matchTtlDays}</span> days in some cases)
        </p>
        <form
          id={`matches-form${suffix}`}
          className="form-inline justify-content-center"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <div className="form-check mb-3">
            <input
              id={`matches-historical-mmr${suffix}`}
              className="form-check-input"
              type="checkbox"
              checked={historical}
              onChange={(event) => {
                setHistorical(event.target.checked);
              }}
            />{" "}
            <label
              htmlFor={`matches-historical-mmr${suffix}`}
              className="text-nowrap form-check-label"
            >
              Link with MMR history
            </label>
          </div>
        </form>
      </div>
      <MatchTable
        id={`matches${suffix}`}
        matches={matches}
        isMainParticipant={isMainParticipant}
        historical={historical}
      />
      {footer}
    </div>
  );
}
