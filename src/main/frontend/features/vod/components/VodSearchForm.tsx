import { Fragment, useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { RACE } from "../../../core/domain/enums";
import { useSettingsStore } from "../../../ui/settings";
import {
  submittedVodSearch,
  vodSearchFields,
  vodSearchRangeErrors,
  vodSearchUrlParams,
  type VodSearchField,
  type VodSearchFields,
  type VodSearchParams,
} from "../model";
import { saveVodSearchField } from "../savedSearch";
import { useCurrentMaps } from "../useCurrentMaps";

interface FilterDefinition {
  readonly prefix: "rating" | "duration";
  /** Legacy element id prefix of the min/max inputs. */
  readonly idRoot: string;
  readonly label: string;
  readonly max: number;
}

// Legacy `fragments/search :: search-filter` inputs, in form order.
const FILTERS: readonly FilterDefinition[] = [
  {
    prefix: "rating",
    idRoot: "vod-search-rating",
    label: "MMR",
    max: SERVER_CONSTANTS.teamRatingMax,
  },
  {
    prefix: "duration",
    idRoot: "vod-search-duration",
    label: "Duration(minutes)",
    max: SERVER_CONSTANTS.matchDurationMax,
  },
];

const searchKey = (params: VodSearchParams) =>
  vodSearchUrlParams(params).toString();

/** The key of the form's search; null for invalid fields. */
function formKey(fields: VodSearchFields): string | null {
  try {
    return searchKey(submittedVodSearch(fields));
  } catch {
    return null;
  }
}

/** Legacy option text: Java `Race.getName()`. */
function raceName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface VodSearchFormProps {
  /** Whether the tab pane is shown: the map list loads then. */
  active: boolean;
  /** The search of the route's URL; null for an invalid one. */
  search: VodSearchParams | null;
  onSubmit: (fields: VodSearchFields) => void;
}

/**
 * Legacy `#form-search-vod`: the search of the URL. A field the user changes is
 * saved for the tab's link. The map list (the current 1v1 maps) loads when the
 * tab is first shown; the map select and the submit wait for it.
 */
export function VodSearchForm({
  active,
  search,
  onSubmit,
}: VodSearchFormProps) {
  const store = useSettingsStore();
  const [fields, setFields] = useState(() => vodSearchFields(search));
  const [error, setError] = useState<string | null>(null);
  // Another search replaces the fields; a submitted one keeps them as typed.
  const urlKey = search === null ? "" : searchKey(search);
  const [shownKey, setShownKey] = useState(urlKey);
  if (urlKey !== shownKey) {
    setShownKey(urlKey);
    if (urlKey !== formKey(fields)) {
      setFields(vodSearchFields(search));
      setError(null);
    }
  }
  const change = (field: VodSearchField, value: string) => {
    setFields({ ...fields, [field]: value });
    saveVodSearchField(store, field, value);
  };
  const maps = useCurrentMaps(active);
  // A failed map list leaves "All" only; the failure is reported globally.
  const loadingMaps = maps.data === undefined && !maps.isError;
  // A link's map of another season isn't in the list.
  const isOtherMap =
    !loadingMaps &&
    fields.mapId !== "" &&
    maps.data?.some((map) => String(map.id) === fields.mapId) !== true;
  return (
    <form
      id="form-search-vod"
      onSubmit={(event) => {
        event.preventDefault();
        const errors = vodSearchRangeErrors(fields);
        setError(errors === "" ? null : errors);
        if (errors === "") onSubmit(fields);
      }}
    >
      {/* Spaces between inline blocks as in the legacy markup. */}
      <RaceSelect
        id="vod-search-race"
        name="race"
        label="Race (PoV)"
        value={fields.race}
        onChange={(value) => {
          change("race", value);
        }}
      />{" "}
      <RaceSelect
        id="vod-search-versus-race"
        name="raceVersus"
        label="Versus Race"
        value={fields.raceVersus}
        onChange={(value) => {
          change("raceVersus", value);
        }}
      />{" "}
      <div className="d-inline-block">
        {FILTERS.map((filter, index) => (
          <Fragment key={filter.prefix}>
            {index > 0 && " "}
            <div className="d-inline-block mr-2">
              <div>{filter.label}</div>
              <FilterInput
                id={`${filter.idRoot}-min`}
                name={`${filter.prefix}Min`}
                label="Min"
                max={filter.max}
                value={fields[`${filter.prefix}Min`]}
                onChange={(value) => {
                  change(`${filter.prefix}Min`, value);
                }}
              />{" "}
              <FilterInput
                id={`${filter.idRoot}-max`}
                name={`${filter.prefix}Max`}
                label="Max"
                max={filter.max}
                value={fields[`${filter.prefix}Max`]}
                onChange={(value) => {
                  change(`${filter.prefix}Max`, value);
                }}
              />
            </div>
          </Fragment>
        ))}
      </div>{" "}
      <div className="form-group d-inline-block mr-2">
        <label htmlFor="vod-search-map">Map</label>
        <select
          id="vod-search-map"
          className="form-control"
          name="mapId"
          value={loadingMaps ? "" : fields.mapId}
          disabled={loadingMaps}
          aria-busy={loadingMaps}
          onChange={(event) => {
            change("mapId", event.target.value);
          }}
        >
          <option value="">{loadingMaps ? "Loading…" : "All"}</option>
          {isOtherMap && (
            <option value={fields.mapId}>{`Map ${fields.mapId}`}</option>
          )}
          {maps.data?.map((map) => (
            <option key={map.id} value={map.id}>
              {map.name}
            </option>
          ))}
        </select>
      </div>{" "}
      <div className="form-group d-inline-block align-bottom mr-2">
        <label htmlFor="vod-search-include-sub-only">
          <span>
            Sub only
            <br />
            VoDs
          </span>
        </label>{" "}
        <input
          id="vod-search-include-sub-only"
          className="form-control"
          name="includeSubOnly"
          type="checkbox"
          value="true"
          checked={fields.includeSubOnly === "true"}
          onChange={(event) => {
            change("includeSubOnly", event.target.checked ? "true" : "");
          }}
        />
      </div>{" "}
      <div
        className={
          error === null
            ? "error-out text-danger font-weight-bold mb-3 d-none"
            : "error-out text-danger font-weight-bold mb-3"
        }
      >
        {error}
      </div>{" "}
      <button
        className="btn btn-primary mb-3 align-bottom"
        type="submit"
        disabled={loadingMaps}
      >
        <span>Find</span>
      </button>
    </form>
  );
}

interface RaceSelectProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function RaceSelect({ id, name, label, value, onChange }: RaceSelectProps) {
  return (
    <div className="form-group d-inline-block mr-2">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="form-control"
        name={name}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        <option value="">All</option>
        {Object.values(RACE).map((race) => (
          <option key={race.fullName} value={race.fullName}>
            {raceName(race.name)}
          </option>
        ))}
      </select>
    </div>
  );
}

interface FilterInputProps {
  id: string;
  name: string;
  label: string;
  max: number;
  value: string;
  onChange: (value: string) => void;
}

function FilterInput({
  id,
  name,
  label,
  max,
  value,
  onChange,
}: FilterInputProps) {
  return (
    <div className="form-group d-inline-block">
      <label htmlFor={id}>{label}</label>
      <input
        type="number"
        min={0}
        max={max}
        step={1}
        className="form-control"
        id={id}
        name={name}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}
