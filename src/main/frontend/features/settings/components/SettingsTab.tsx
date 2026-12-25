import type { ReactNode } from "react";
import {
  CHART_BEGIN_AT_ZERO,
  CHART_HEIGHT_GROUP,
  CHART_MMR_TOOLTIP_LAYOUT,
  CHART_TOOLTIP_POSITION,
  CHART_TOOLTIP_X_ALIGN,
  CHART_TOOLTIP_Y_ALIGN,
  CHEATERS_VISIBLE,
  EMBED_BACKDROP_CLOSE,
  GAMES_PLAYED_NUMBER,
  MULTI_RACE_MAIN_RACE_THRESHOLD,
  PLAYER_SEARCH_STATS_GRAY_OUT_PREVIOUS,
  PLAYER_SEARCH_STATS_INCLUDE_PREVIOUS,
  THEME_GROUP,
} from "../../../core/settings/keys";
import { StreamFilters } from "../../community";
import { InfoIcon } from "../../../ui/InfoIcon";
import { useSetting } from "../../../ui/settings";
import {
  SettingCheckbox,
  SettingNumberInput,
  SettingRadioGroup,
  SettingSelect,
} from "./SettingControls";

export function SettingsTab() {
  // The other positions align the tooltip by the caret (tooltipPlacement).
  const alignDisabled = useSetting(CHART_TOOLTIP_POSITION) !== "cursorXCursorY";
  return (
    <>
      <h3>Settings</h3>
      <div className="mb-3 text-left">
        <form
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <fieldset className="form-group">
            <SettingsRow legend="Theme">
              <div className="col-sm-10">
                <SettingRadioGroup
                  group={THEME_GROUP}
                  name="theme"
                  labels={{ device: "Device", light: "Light", dark: "Dark" }}
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Featured streams">
              <div id="stream-filters-featured" className="col-sm-padding">
                <StreamFilters variant="featured" />
              </div>
            </SettingsRow>
            <SettingsRow legend="Chart height">
              <div className="col-sm-10">
                <SettingRadioGroup
                  group={CHART_HEIGHT_GROUP}
                  name="chart-height"
                  labels={{ high: "High", medium: "Medium", low: "Low" }}
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Chart tooltip">
              <div>
                <SettingSelect
                  setting={CHART_TOOLTIP_POSITION}
                  label="Position"
                  options={[
                    { value: "dataXCursorY", label: "x: data, y: cursor" },
                    { value: "cursorXCursorY", label: "x: cursor, y: cursor" },
                    { value: "average", label: "x: data, y: data" },
                  ]}
                />
                <SettingSelect
                  setting={CHART_TOOLTIP_X_ALIGN}
                  label="X align"
                  disabled={alignDisabled}
                  options={[
                    { value: "left", label: "Left" },
                    { value: "center", label: "Center" },
                    { value: "right", label: "Right" },
                    { value: "auto", label: "Auto" },
                  ]}
                />
                <SettingSelect
                  setting={CHART_TOOLTIP_Y_ALIGN}
                  label="Y align"
                  disabled={alignDisabled}
                  options={[
                    { value: "top", label: "Top" },
                    { value: "center", label: "Center" },
                    { value: "bottom", label: "Bottom" },
                    { value: "auto", label: "Auto" },
                  ]}
                />
                <SettingSelect
                  setting={CHART_MMR_TOOLTIP_LAYOUT}
                  label="MMR tooltip layout"
                  options={[
                    { value: "vertical", label: "Vertical" },
                    { value: "horizontal", label: "Horizontal" },
                  ]}
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Y axis">
              <div className="col-sm-10">
                <SettingCheckbox
                  setting={CHART_BEGIN_AT_ZERO}
                  name="begin-at-zero"
                  label="Begin at zero"
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Stats">
              <div>
                <SettingSelect
                  setting={GAMES_PLAYED_NUMBER}
                  label="Games played"
                  options={[
                    { value: "match", label: "1v1 match = 1 game(aoe4world)" },
                    {
                      value: "participant",
                      label: "1v1 match = 2 games(rankedftw)",
                    },
                  ]}
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Player search">
              <div className="col-sm-10">
                <SettingCheckbox
                  setting={PLAYER_SEARCH_STATS_INCLUDE_PREVIOUS}
                  label="Include previous season stats"
                />
                <SettingCheckbox
                  setting={PLAYER_SEARCH_STATS_GRAY_OUT_PREVIOUS}
                  label="Gray out previous season stats"
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Team UI">
              <div>
                <SettingNumberInput
                  setting={MULTI_RACE_MAIN_RACE_THRESHOLD}
                  min={0}
                  max={100}
                  label={
                    <>
                      <span>
                        Multi-race bar
                        <br />
                        Main race games threshold(max %)
                      </span>{" "}
                      <InfoIcon text="Enables multi-race bar if no more than the specified percentage of games were played on main race. 0: disable, 100: always on." />
                    </>
                  }
                />
              </div>
            </SettingsRow>
            <SettingsRow legend="Cheaters">
              <div className="col-sm-10">
                <SettingCheckbox setting={CHEATERS_VISIBLE} label="Visible" />
              </div>
            </SettingsRow>
            <SettingsRow legend="Embedded content">
              <div className="col-sm-10">
                <SettingCheckbox
                  setting={EMBED_BACKDROP_CLOSE}
                  label="Click on backdrop to close"
                />
              </div>
            </SettingsRow>
          </fieldset>
        </form>
      </div>
    </>
  );
}

interface SettingsRowProps {
  legend: string;
  children: ReactNode;
}

function SettingsRow({ legend, children }: SettingsRowProps) {
  return (
    <div className="row mb-3">
      <legend className="col-form-label col-sm-2 pt-0">{legend}</legend>
      {children}
    </div>
  );
}
