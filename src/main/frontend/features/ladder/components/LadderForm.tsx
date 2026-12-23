import { useState } from "react";
import {
  LEAGUE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../../core/domain/enums";
import { formDataParams } from "../../../core/domain/urls";
import type { LadderFilter } from "../../../core/queries/stats";
import { LEAGUE_ICON_URLS } from "../../../ui/leagueIcons";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import {
  defaultLadderFilter,
  ladderFilterUrlParams,
  parseLadderFilter,
} from "../filter";
import { ladderFormErrors } from "../model";

/** Legacy option text. */
const TEAM_FORMAT_OPTIONS: readonly (readonly [string, string])[] = [
  [TEAM_FORMAT._1V1.fullName, "1V1"],
  [TEAM_FORMAT._2V2.fullName, "2V2"],
  [TEAM_FORMAT._3V3.fullName, "3V3"],
  [TEAM_FORMAT._4V4.fullName, "4V4"],
  [TEAM_FORMAT.ARCHON.fullName, "Archon"],
];

/** Formats without solo (random) teams. */
const ARRANGED_ONLY = new Set<string>([
  TEAM_FORMAT._1V1.fullName,
  TEAM_FORMAT.ARCHON.fullName,
]);

const REGIONS = Object.values(REGION).map((region) => region.fullName);
const LEAGUES = Object.values(LEAGUE);

interface FormState {
  /** "" until a filter sets it: the newest season. */
  readonly season: string;
  readonly queue: string;
  readonly teamType: string;
  readonly regions: ReadonlySet<string>;
  readonly leagues: ReadonlySet<string>;
}

/** Without a filter: the newest season's defaults. */
function stateOf(filter: LadderFilter | null): FormState {
  if (filter === null)
    return { ...stateOf(defaultLadderFilter(0)), season: "" };
  return {
    season: String(filter.season),
    queue: filter.queue,
    teamType: filter.teamType,
    regions: new Set(filter.regions),
    leagues: new Set(filter.leagues),
  };
}

function toggled(
  values: ReadonlySet<string>,
  value: string,
  checked: boolean,
): ReadonlySet<string> {
  const result = new Set(values);
  if (checked) result.add(value);
  else result.delete(value);
  return result;
}

export interface LadderFormProps {
  /** Legacy form id, the prefix of the input ids. */
  idPrefix: string;
  /** The requested filter (submitted or restored); null: the defaults. */
  filter: LadderFilter | null;
  onSubmit: (filter: LadderFilter) => void;
  /** Shows a submitted form's invalid parameters. */
  showError: (error: unknown) => void;
  /** Accessible name. */
  label: string;
}

/**
 * Legacy `fragments/generator-form :: form`: season, format, team type,
 * regions and leagues. It follows the requested filter, like legacy
 * `LadderUtil.restoreLadderFormState`.
 */
export function LadderForm({
  idPrefix,
  filter,
  onSubmit,
  showError,
  label,
}: LadderFormProps) {
  const [state, setState] = useState(() => stateOf(filter));
  // Another filter replaces the fields; its pages keep unsubmitted changes.
  const filterKey =
    filter === null ? "" : ladderFilterUrlParams(filter).toString();
  const [stateKey, setStateKey] = useState(filterKey);
  if (filterKey !== stateKey) {
    setStateKey(filterKey);
    setState(stateOf(filter));
  }
  // null: never checked (legacy shows an empty block); "" valid (hidden).
  const [errors, setErrors] = useState<string | null>(null);
  const seasons = useSeasonOptions();
  const arrangedOnly = ARRANGED_ONLY.has(state.queue);
  const season = state.season === "" ? (seasons[0]?.id ?? "") : state.season;
  return (
    <form
      aria-label={label}
      onSubmit={(event) => {
        event.preventDefault();
        const fields = formDataParams(new FormData(event.currentTarget));
        const formErrors = ladderFormErrors(fields);
        setErrors(formErrors);
        if (formErrors !== "") return;
        let submitted: LadderFilter;
        try {
          submitted = parseLadderFilter(fields);
        } catch (error) {
          showError(error);
          return;
        }
        onSubmit(submitted);
      }}
    >
      <div className="form-row">
        <div className="col-md-4 mb-3">
          <select
            id={`${idPrefix}-season-picker`}
            aria-label="Season"
            className="form-control"
            name="season"
            value={season}
            onChange={(event) => {
              setState({ ...state, season: event.target.value });
            }}
          >
            {seasons.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4 mb-3">
          <select
            id={`${idPrefix}-team-format-picker`}
            aria-label="Format"
            className="form-control team-format-picker"
            name="queue"
            value={state.queue}
            onChange={(event) => {
              const queue = event.target.value;
              setState({
                ...state,
                queue,
                // Legacy `onLadderFormTeamFormatChange`.
                teamType: ARRANGED_ONLY.has(queue)
                  ? TEAM_TYPE.ARRANGED.fullName
                  : state.teamType,
              });
            }}
          >
            {TEAM_FORMAT_OPTIONS.map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-4 mb-3">
          <select
            id={`${idPrefix}-team-type-picker`}
            aria-label="Team type"
            className="form-control team-type-picker"
            name="teamType"
            value={state.teamType}
            onChange={(event) => {
              setState({ ...state, teamType: event.target.value });
            }}
          >
            <option value={TEAM_TYPE.ARRANGED.fullName}>Team</option>
            <option value={TEAM_TYPE.RANDOM.fullName} disabled={arrangedOnly}>
              Solo
            </option>
          </select>
        </div>
      </div>

      <div className="group-checkbox" data-name="region">
        {REGIONS.map((region) => (
          <CheckboxIcon
            key={region}
            id={`${idPrefix}-${region}`}
            name="region"
            value={region}
            checked={state.regions.has(region)}
            onChange={(checked) => {
              setState({
                ...state,
                regions: toggled(state.regions, region, checked),
              });
            }}
            src={REGION_FLAG_URLS.get(region.toLowerCase())}
            iconClassName="form-icon-long"
          />
        ))}
      </div>

      <div className="group-checkbox" data-name="league">
        {LEAGUES.map((league) => (
          <CheckboxIcon
            key={league.fullName}
            id={`${idPrefix}-${league.fullName}`}
            name="league"
            value={league.fullName}
            checked={state.leagues.has(league.fullName)}
            onChange={(checked) => {
              setState({
                ...state,
                leagues: toggled(state.leagues, league.fullName, checked),
              });
            }}
            src={LEAGUE_ICON_URLS.get(league)}
            iconClassName="form-icon"
          />
        ))}
      </div>

      <div
        className={
          "error-out text-danger font-weight-bold mb-3" +
          (errors === "" ? " d-none" : "")
        }
        role="alert"
      >
        {errors}
      </div>

      <button className="btn btn-primary mb-3" type="submit">
        <span>Show</span>
      </button>
    </form>
  );
}

interface CheckboxIconProps {
  id: string;
  name: string;
  value: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  src: string | undefined;
  iconClassName: string;
}

// Legacy markup has whitespace between the inline items: a gap.
function CheckboxIcon(props: CheckboxIconProps) {
  return (
    <>
      {" "}
      <CheckboxIconItem {...props} />
    </>
  );
}

function CheckboxIconItem({
  id,
  name,
  value,
  checked,
  onChange,
  src,
  iconClassName,
}: CheckboxIconProps) {
  return (
    <div className="form-group form-check form-check-inline">
      <input
        id={id}
        className="form-check-input"
        type="checkbox"
        name={name}
        value={value}
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      <label className="form-check-label" htmlFor={id}>
        <img className={iconClassName} src={src} alt={value} title={value} />
      </label>
    </div>
  );
}
