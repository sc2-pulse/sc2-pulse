import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import {
  LEAGUE,
  RACE,
  REGION,
  TEAM_FORMAT,
  type TeamFormat,
} from "../../../core/domain/enums";
import { formDataParams } from "../../../core/domain/urls";
import {
  TEAM_SEARCH_LEAGUE,
  TEAM_SEARCH_QUEUE,
  TEAM_SEARCH_REGION,
  TEAM_SEARCH_SORT,
} from "../../../core/settings/keys";
import type { Setting } from "../../../core/settings/setting";
import { useSetting, useSettingState } from "../../../ui/settings";
import { TEAM_SEARCH_WINS_MAX } from "../model";

/** Race filters apply to 1v1 only (legacy `data-state-link-values`). */
const RACE_QUEUE = TEAM_FORMAT._1V1.fullName;

/** Legacy option text: Java `TeamFormat.getName()`. */
const TEAM_FORMAT_NAMES: Readonly<Record<TeamFormat["fullName"], string>> = {
  LOTV_1V1: "1v1",
  LOTV_2V2: "2v2",
  LOTV_3V3: "3v3",
  LOTV_4V4: "4v4",
  LOTV_ARCHON: "Archon",
};

/** Legacy option text: Java `Race.getName()`. */
function raceName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface TeamSearchFormProps {
  /** The form's fields. */
  onSubmit: (fields: URLSearchParams) => void;
}

/**
 * Legacy `#form-search-team`. Format, league, region and sort are saved
 * settings, like legacy `.serializable` selects; race, MMR and wins are not.
 * The sort orders the shown teams, it is not a search field.
 */
export function TeamSearchForm({ onSubmit }: TeamSearchFormProps) {
  const queue = useSetting(TEAM_SEARCH_QUEUE);
  const raceFilter = queue === RACE_QUEUE;
  return (
    <form
      id="form-search-team"
      className="d-flex form-flex flex-wrap-gap justify-content-center row-gap-1-5 mb-3 text-left"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(formDataParams(new FormData(event.currentTarget)));
      }}
    >
      <SettingSelect
        id="search-team-queue"
        label="Format"
        name="queue"
        required
        setting={TEAM_SEARCH_QUEUE}
        options={Object.values(TEAM_FORMAT).map((format) => [
          format.fullName,
          TEAM_FORMAT_NAMES[format.fullName],
        ])}
      />
      <SettingSelect
        id="search-team-league"
        label="League"
        name="league"
        required
        setting={TEAM_SEARCH_LEAGUE}
        options={Object.values(LEAGUE).map((league) => [
          league.fullName,
          league.name,
        ])}
      />
      <div className="form-group">
        <label htmlFor="search-team-race">Race</label>
        {/* Uncontrolled like legacy: not saved. Not submitted while
            disabled, also where FormData keeps disabled fields. */}
        <select
          className="form-control"
          id="search-team-race"
          name={raceFilter ? "race" : undefined}
          disabled={!raceFilter}
        >
          <option value="">All</option>
          {Object.values(RACE).map((race) => (
            <option key={race.fullName} value={race.fullName}>
              {raceName(race.name)}
            </option>
          ))}
        </select>
      </div>
      <SettingSelect
        id="search-team-region"
        label="Region"
        name="region"
        setting={TEAM_SEARCH_REGION}
        options={[
          ["", "All"],
          ...Object.values(REGION).map(
            (region) =>
              [
                region.fullName,
                SERVER_CONSTANTS.regionNames[region.fullName],
              ] as const,
          ),
        ]}
      />
      <div className="form-group">
        <label htmlFor="search-team-rating">MMR</label>
        <input
          type="number"
          className="form-control"
          id="search-team-rating"
          name="rating"
          min={0}
          max={SERVER_CONSTANTS.teamRatingMax}
        />
      </div>
      <div className="form-group">
        <label htmlFor="search-team-wins">Wins</label>
        <input
          type="number"
          className="form-control"
          id="search-team-wins"
          name="wins"
          min={0}
          max={TEAM_SEARCH_WINS_MAX}
        />
      </div>
      <SettingSelect
        id="search-team-sort"
        label="Sort"
        setting={TEAM_SEARCH_SORT}
        options={[
          ["lastPlayedTimestamp", "Last played"],
          ["rating", "MMR"],
        ]}
      />
      <button className="btn btn-primary" type="submit">
        Find
      </button>
    </form>
  );
}

interface SettingSelectProps<T extends string> {
  id: string;
  label: string;
  /** Left out for selects that are not submitted. */
  name?: string;
  required?: boolean;
  setting: Setting<T>;
  /** Value and text. */
  options: readonly (readonly [string, string])[];
}

function SettingSelect<T extends string>({
  id,
  label,
  name,
  required = false,
  setting,
  options,
}: SettingSelectProps<T>) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <select
        className="form-control"
        id={id}
        name={name}
        required={required}
        value={value}
        onChange={(event) => {
          const parsed = setting.codec.parse(event.target.value);
          if (parsed !== undefined) setValue(parsed);
        }}
      >
        {options.map(([optionValue, text]) => (
          <option key={optionValue} value={optionValue}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
