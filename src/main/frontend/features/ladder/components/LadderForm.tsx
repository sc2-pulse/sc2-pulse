import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  LEAGUE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../../core/domain/enums";
import { indexSeasons, withSeasonMeta } from "../../../core/domain/seasons";
import { formDataParams } from "../../../core/domain/urls";
import { seasonsQuery } from "../../../core/queries/seasons";
import type { LadderFilter } from "../../../core/queries/stats";
import { useApiClient } from "../../../ui/api";
import { useFormats } from "../../../ui/formats";
import { LEAGUE_ICON_URLS } from "../../../ui/leagueIcons";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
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

/** Legacy defaults: the newest season, 1v1 teams, everything checked. */
const DEFAULT_STATE: FormState = {
  season: "",
  queue: TEAM_FORMAT._1V1.fullName,
  teamType: TEAM_TYPE.ARRANGED.fullName,
  regions: new Set(REGIONS),
  leagues: new Set(LEAGUES.map((league) => league.fullName)),
};

function stateOf(filter: LadderFilter | null): FormState {
  if (filter === null) return DEFAULT_STATE;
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
  /** The form's fields, without errors. */
  onSubmit: (fields: URLSearchParams) => void;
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
  label,
}: LadderFormProps) {
  const [state, setState] = useState(() => stateOf(filter));
  const [stateFilter, setStateFilter] = useState(filter);
  if (filter !== stateFilter) {
    setStateFilter(filter);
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
        if (formErrors === "") onSubmit(fields);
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

interface SeasonOption {
  readonly id: string;
  readonly name: string;
}

/**
 * Seasons of the region with the most seasons, newest first (legacy
 * `SeasonUtil.updateSeasons`); names are as of their loading.
 */
function useSeasonOptions(): readonly SeasonOption[] {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const formats = useFormats();
  const { data, dataUpdatedAt } = useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
  });
  return useMemo(() => {
    if (data === undefined || data.length === 0) return [];
    return indexSeasons(data).seasons.map((season) => ({
      id: String(season.pulseSeasonId),
      name: withSeasonMeta(season, dataUpdatedAt, formats.monthDate)
        .descriptiveName,
    }));
  }, [data, dataUpdatedAt, formats]);
}
