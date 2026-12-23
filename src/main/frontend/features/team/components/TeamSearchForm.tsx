import { useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { LEAGUE, RACE, REGION, TEAM_FORMAT } from "../../../core/domain/enums";
import { TEAM_FORMAT_NAMES } from "../../../core/domain/teams";
import { TEAM_SEARCH_SORT } from "../../../core/settings/keys";
import { useSettingsStore, useSettingState } from "../../../ui/settings";
import {
  hasRaceFilter,
  submittedTeamSearch,
  TEAM_SEARCH_WINS_MAX,
  teamSearchFields,
  teamSearchUrlParams,
  type TeamSearchFields,
  type TeamSearchParams,
} from "../model";
import { saveTeamSearchField } from "../savedSearch";

const searchKey = (params: TeamSearchParams) =>
  teamSearchUrlParams(params).toString();

/** The key of the form's search; null for invalid fields. */
function formKey(fields: TeamSearchFields): string | null {
  try {
    return searchKey(submittedTeamSearch(fields));
  } catch {
    return null;
  }
}

/** Legacy option text: Java `Race.getName()`. */
function raceName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface TeamSearchFormProps {
  /** The search of the route's URL; null for the bare route or an invalid one. */
  search: TeamSearchParams | null;
  onSubmit: (fields: TeamSearchFields) => void;
}

/**
 * Legacy `#form-search-team`: the search of the URL. A format, league or region
 * the user chooses is saved for the tab's link. The sort is a setting, not a
 * search field: it orders the shown teams.
 */
export function TeamSearchForm({ search, onSubmit }: TeamSearchFormProps) {
  const store = useSettingsStore();
  const [sort, setSort] = useSettingState(TEAM_SEARCH_SORT);
  const [fields, setFields] = useState(() => teamSearchFields(search));
  // Another search replaces the fields; a submitted one keeps them, e.g. the
  // disabled race.
  const urlKey = search === null ? "" : searchKey(search);
  const [shownKey, setShownKey] = useState(urlKey);
  if (urlKey !== shownKey) {
    setShownKey(urlKey);
    if (urlKey !== formKey(fields)) setFields(teamSearchFields(search));
  }
  const change = (field: keyof TeamSearchFields, value: string) => {
    setFields({ ...fields, [field]: value });
    saveTeamSearchField(store, field, value);
  };
  return (
    <form
      id="form-search-team"
      className="d-flex form-flex flex-wrap-gap justify-content-center row-gap-1-5 mb-3 text-left"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(fields);
      }}
    >
      <Select
        id="search-team-queue"
        label="Format"
        name="queue"
        required
        value={fields.queue}
        onChange={(value) => {
          change("queue", value);
        }}
        options={Object.values(TEAM_FORMAT).map((format) => [
          format.fullName,
          TEAM_FORMAT_NAMES[format.fullName],
        ])}
      />
      <Select
        id="search-team-league"
        label="League"
        name="league"
        required
        value={fields.league}
        onChange={(value) => {
          change("league", value);
        }}
        options={Object.values(LEAGUE).map((league) => [
          league.fullName,
          league.name,
        ])}
      />
      <Select
        id="search-team-race"
        label="Race"
        name="race"
        disabled={!hasRaceFilter(fields)}
        value={fields.race}
        onChange={(value) => {
          change("race", value);
        }}
        options={[
          ["", "All"],
          ...Object.values(RACE).map(
            (race) => [race.fullName, raceName(race.name)] as const,
          ),
        ]}
      />
      <Select
        id="search-team-region"
        label="Region"
        name="region"
        value={fields.region}
        onChange={(value) => {
          change("region", value);
        }}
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
      <NumberInput
        id="search-team-rating"
        label="MMR"
        name="rating"
        max={SERVER_CONSTANTS.teamRatingMax}
        value={fields.rating}
        onChange={(value) => {
          change("rating", value);
        }}
      />
      <NumberInput
        id="search-team-wins"
        label="Wins"
        name="wins"
        max={TEAM_SEARCH_WINS_MAX}
        value={fields.wins}
        onChange={(value) => {
          change("wins", value);
        }}
      />
      <Select
        id="search-team-sort"
        label="Sort"
        value={sort}
        onChange={(value) => {
          const parsed = TEAM_SEARCH_SORT.codec.parse(value);
          if (parsed !== undefined) setSort(parsed);
        }}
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

interface SelectProps {
  id: string;
  label: string;
  /** Left out for selects that are not submitted. */
  name?: string;
  required?: boolean;
  disabled?: boolean;
  value: string;
  onChange: (value: string) => void;
  /** Value and text. */
  options: readonly (readonly [string, string])[];
}

function Select({
  id,
  label,
  name,
  required = false,
  disabled = false,
  value,
  onChange,
  options,
}: SelectProps) {
  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <select
        className="form-control"
        id={id}
        name={name}
        required={required}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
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

interface NumberInputProps {
  id: string;
  label: string;
  name: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
}

function NumberInput({
  id,
  label,
  name,
  max,
  value,
  onChange,
}: NumberInputProps) {
  return (
    <div className="form-group">
      <label htmlFor={id}>{label}</label>
      <input
        type="number"
        className="form-control"
        id={id}
        name={name}
        min={0}
        max={max}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
