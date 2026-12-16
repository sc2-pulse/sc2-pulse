import type { ChangeEvent, ReactNode } from "react";
import type { TeamFormat } from "../../../core/domain/enums";
import type { Setting } from "../../../core/settings/setting";
import type { MmrHistorySettings } from "../../../core/settings/keys";
import { InfoIcon } from "../../../ui/InfoIcon";
import { useSettingState } from "../../../ui/settings";
import { MMR_Y_AXES, type MmrYAxis } from "../model/history";

const Y_AXIS_NAMES: Readonly<Record<MmrYAxis, string>> = {
  mmr: "MMR",
  "percent-region": "Top% Region",
};

/** The character tab's team format filter (legacy `<prefix>-queue-filter`). */
export interface MmrQueueSelect {
  readonly value: TeamFormat;
  readonly options: readonly TeamFormat[];
  readonly onChange: (queue: TeamFormat) => void;
}

export interface MmrHistoryFormProps {
  prefix: string;
  keys: MmrHistorySettings;
  /** The full form of the character tab: team format and best race. */
  queueSelect?: MmrQueueSelect | undefined;
}

// Legacy `fragments/section :: form-mmr-history`. Every control except the
// team format is a setting; the controller follows the data settings, the
// chart the others.
export function MmrHistoryForm({
  prefix,
  keys,
  queueSelect,
}: MmrHistoryFormProps) {
  const [yAxis, setYAxis] = useSettingState(keys.yAxis);
  const [depth, setDepth] = useSettingState(keys.depth);
  const [timeAxis] = useSettingState(keys.timeAxis);
  return (
    <form
      className="chart-input-group"
      data-chart-group-id={prefix}
      onSubmit={(event) => {
        // No submit: Enter in the depth input would reload the page.
        event.preventDefault();
      }}
    >
      <div className="form-row">
        <div className="form-group col">
          <label htmlFor={`${prefix}-y-axis`} className="text-nowrap">
            Y axis
          </label>
          <select
            id={`${prefix}-y-axis`}
            className="form-control text-center"
            value={yAxis}
            onChange={(event) => {
              const value = MMR_Y_AXES.find((v) => v === event.target.value);
              if (value !== undefined) setYAxis(value);
            }}
          >
            {MMR_Y_AXES.map((value) => (
              <option key={value} value={value}>
                {Y_AXIS_NAMES[value]}
              </option>
            ))}
          </select>
        </div>
        {queueSelect !== undefined && (
          <div className="form-group col">
            <label htmlFor={`${prefix}-queue-filter`} className="text-nowrap">
              Team format
            </label>
            <select
              id={`${prefix}-queue-filter`}
              className="form-control text-center"
              value={queueSelect.value.fullName}
              onChange={(event) => {
                const queue = queueSelect.options.find(
                  (option) => option.fullName === event.target.value,
                );
                if (queue !== undefined) queueSelect.onChange(queue);
              }}
            >
              {queueSelect.options.map((queue) => (
                <option key={queue.fullName} value={queue.fullName}>
                  {queue.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="form-group col">
          <label htmlFor={`${prefix}-depth`} className="text-nowrap">
            Depth(days)
          </label>
          <input
            id={`${prefix}-depth`}
            className="form-control text-center"
            type="number"
            min="1"
            max="10000"
            value={depth}
            onChange={(event) => {
              setDepth(event.target.value);
            }}
          />
        </div>
      </div>
      {queueSelect !== undefined && (
        <>
          <SettingCheck prefix={prefix} id="best-race" setting={keys.bestRace}>
            Best race
          </SettingCheck>{" "}
        </>
      )}
      <SettingCheck prefix={prefix} id="season-last" setting={keys.endOfSeason}>
        End of season
      </SettingCheck>
      {/* Spaces between the inline checks, like the legacy markup. */}{" "}
      <SettingCheck prefix={prefix} id="x-type" setting={keys.timeAxis}>
        Time axis
      </SettingCheck>{" "}
      <SettingCheck
        prefix={prefix}
        id="seasons"
        setting={keys.seasons}
        disabled={!timeAxis}
        info="Time axis required"
      >
        Seasons
      </SettingCheck>{" "}
      <SettingCheck
        prefix={prefix}
        id="patches"
        setting={keys.patches}
        disabled={!timeAxis}
        info="Time axis required"
      >
        Patches
      </SettingCheck>{" "}
      <SettingCheck prefix={prefix} id="leagues" setting={keys.leagues}>
        Leagues
      </SettingCheck>{" "}
      <SettingCheck
        prefix={prefix}
        id="tier-thresholds"
        setting={keys.tierThresholds}
        disabled={yAxis !== "percent-region"}
        info={'Only available for "Top% Global" and "Top% Region" Y axis types'}
      >
        Tier thresholds
      </SettingCheck>{" "}
      <SettingCheck prefix={prefix} id="zoom" setting={keys.zoom}>
        Zoom
      </SettingCheck>
    </form>
  );
}

interface SettingCheckProps {
  prefix: string;
  id: string;
  setting: Setting<boolean>;
  /** Legacy `data-state-link-*`: disabled while the linked control says so. */
  disabled?: boolean;
  /** An info icon after the label. */
  info?: string;
  children: ReactNode;
}

function SettingCheck({
  prefix,
  id,
  setting,
  disabled = false,
  info,
  children,
}: SettingCheckProps) {
  const [checked, setChecked] = useSettingState(setting);
  const inputId = `${prefix}-${id}`;
  return (
    <div className="form-check form-check-inline mb-3">
      <input
        id={inputId}
        className="form-check-input"
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          setChecked(event.target.checked);
        }}
      />
      <label
        htmlFor={inputId}
        className={
          info === undefined
            ? "text-nowrap form-check-label"
            : "text-nowrap form-check-label mr-1"
        }
      >
        {children}
      </label>
      {info !== undefined && <InfoIcon text={info} />}
    </div>
  );
}
