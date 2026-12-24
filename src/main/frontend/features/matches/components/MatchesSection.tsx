import type { ReactNode } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { LOADING_STATUS } from "../../../core/domain/enums";
import type { LadderMatch } from "../../../core/queries/matches";
import type { Setting } from "../../../core/settings/setting";
import { FloatingLoadingIndicator } from "../../../ui/LoadingIndicator";
import { useSetting, useSettingState } from "../../../ui/settings";
import type { IsMainParticipant } from "../model";
import { MatchTable } from "./MatchTable";
import { MatchTypeSelect } from "./MatchTypeSelect";

export interface MatchesSectionProps {
  /** Legacy id suffix, e.g. "-vod": `#matches-vod`, `#matches-form-vod`. */
  suffix: string;
  matches: readonly LadderMatch[];
  /** Other matches load, these stay until then. */
  isReplacing?: boolean;
  isMainParticipant: IsMainParticipant;
  /** The "Link with MMR history" checkbox (`matches-historical-mmr<suffix>`). */
  historicalSetting: Setting<boolean>;
  /** The match type select (`matches-type<suffix>`): "all" or a match type. */
  typeSetting?: Setting<string> | undefined;
  /** After the table, e.g. the VOD search's "More matches". */
  footer?: ReactNode;
}

// Legacy `fragments/section :: matches`. Legacy's "More matches" button
// (`loadMoreCtl`) was the VOD search's only.
export function MatchesSection({
  suffix,
  matches,
  isReplacing = false,
  isMainParticipant,
  historicalSetting,
  typeSetting,
  footer,
}: MatchesSectionProps) {
  const historical = useSetting(historicalSetting);
  return (
    <div>
      <h3>Recent ladder matches</h3>
      <MatchesHeader
        suffix={suffix}
        historicalSetting={historicalSetting}
        typeSelect={
          typeSetting !== undefined && (
            <SettingMatchTypeSelect suffix={suffix} setting={typeSetting} />
          )
        }
      />
      <div className="position-relative">
        {isReplacing && (
          <FloatingLoadingIndicator status={LOADING_STATUS.IN_PROGRESS} />
        )}
        <MatchTable
          id={`matches${suffix}`}
          matches={matches}
          isMainParticipant={isMainParticipant}
          historical={historical}
        />
      </div>
      {footer}
    </div>
  );
}

export interface MatchesHeaderProps {
  /** Legacy id suffix, e.g. "-vod": `#matches-form-vod`. */
  suffix: string;
  historicalSetting: Setting<boolean>;
  /** The `MatchTypeSelect`; none if the matches have no type filter. */
  typeSelect?: ReactNode;
}

/** Legacy `fragments/section :: matches-header`: the warning and the form. */
export function MatchesHeader({
  suffix,
  historicalSetting,
  typeSelect,
}: MatchesHeaderProps) {
  const [historical, setHistorical] = useSettingState(historicalSetting);
  return (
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
        {typeSelect}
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
  );
}

interface SettingMatchTypeSelectProps {
  suffix: string;
  setting: Setting<string>;
}

function SettingMatchTypeSelect({
  suffix,
  setting,
}: SettingMatchTypeSelectProps) {
  const [type, setType] = useSettingState(setting);
  return <MatchTypeSelect suffix={suffix} value={type} onChange={setType} />;
}
