import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo, useState } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { RACE } from "../../../core/domain/enums";
import { current1v1MapsQuery } from "../../../core/queries/matches";
import { seasonsQuery } from "../../../core/queries/seasons";
import {
  VOD_SEARCH_DURATION_MAX,
  VOD_SEARCH_DURATION_MIN,
  VOD_SEARCH_INCLUDE_SUB_ONLY,
  VOD_SEARCH_MAP,
  VOD_SEARCH_RACE,
  VOD_SEARCH_RATING_MAX,
  VOD_SEARCH_RATING_MIN,
  VOD_SEARCH_VERSUS_RACE,
} from "../../../core/settings/keys";
import type { Setting } from "../../../core/settings/setting";
import { useApiClient } from "../../../ui/api";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSettingState, useSettingValues } from "../../../ui/settings";
import { vodSearchRangeErrors } from "../model";

interface FilterDefinition {
  readonly prefix: "rating" | "duration";
  /** Legacy element id prefix of the min/max inputs. */
  readonly idRoot: string;
  readonly label: string;
  readonly max: number;
  readonly minSetting: Setting<string>;
  readonly maxSetting: Setting<string>;
}

// Legacy `fragments/search :: search-filter` inputs, in form order. The
// settings keys are the legacy input ids.
const FILTERS: readonly FilterDefinition[] = [
  {
    prefix: "rating",
    idRoot: "vod-search-rating",
    label: "MMR",
    max: SERVER_CONSTANTS.teamRatingMax,
    minSetting: VOD_SEARCH_RATING_MIN,
    maxSetting: VOD_SEARCH_RATING_MAX,
  },
  {
    prefix: "duration",
    idRoot: "vod-search-duration",
    label: "Duration(minutes)",
    max: SERVER_CONSTANTS.matchDurationMax,
    minSetting: VOD_SEARCH_DURATION_MIN,
    maxSetting: VOD_SEARCH_DURATION_MAX,
  },
];
const FILTER_SETTINGS: readonly Setting<string>[] = FILTERS.flatMap(
  (filter) => [filter.minSetting, filter.maxSetting],
);

/** Legacy option text: Java `Race.getName()`. */
function raceName(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface VodSearchFormProps {
  /** Whether the tab pane is shown: the map list loads then. */
  active: boolean;
  /** The form's fields. */
  onSubmit: (fields: URLSearchParams) => void;
}

/**
 * Legacy `#form-search-vod`. Every field is a saved setting, like legacy
 * `.serializable` inputs. The map list (the current 1v1 maps) loads when the
 * tab is first shown; the map select and the submit wait for it.
 */
export function VodSearchForm({ active, onSubmit }: VodSearchFormProps) {
  const filterValues = useSettingValues(FILTER_SETTINGS);
  const [race, setRace] = useSettingState(VOD_SEARCH_RACE);
  const [raceVersus, setRaceVersus] = useSettingState(VOD_SEARCH_VERSUS_RACE);
  const [subOnly, setSubOnly] = useSettingState(VOD_SEARCH_INCLUDE_SUB_ONLY);
  const maps = useCurrentMaps(active);
  const [storedMapId, setMapId] = useSettingState(VOD_SEARCH_MAP);
  // A stored map of another season is no filter, like legacy's select.
  const mapId =
    maps.data?.some((map) => String(map.id) === storedMapId) === true
      ? storedMapId
      : "";
  // A failed map list leaves "All" only; the failure is reported globally.
  const loadingMaps = maps.data === undefined && !maps.isError;
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      id="form-search-vod"
      onSubmit={(event) => {
        event.preventDefault();
        const errors = vodSearchRangeErrors({
          rating: { min: filterValues[0] ?? "", max: filterValues[1] ?? "" },
          duration: { min: filterValues[2] ?? "", max: filterValues[3] ?? "" },
        });
        setError(errors === "" ? null : errors);
        if (errors !== "") return;
        const fields = new URLSearchParams([
          ["race", race],
          ["raceVersus", raceVersus],
          ["ratingMin", filterValues[0] ?? ""],
          ["ratingMax", filterValues[1] ?? ""],
          ["durationMin", filterValues[2] ?? ""],
          ["durationMax", filterValues[3] ?? ""],
          ["mapId", mapId],
        ]);
        if (subOnly) fields.append("includeSubOnly", "true");
        onSubmit(fields);
      }}
    >
      {/* Spaces between inline blocks as in the legacy markup. */}
      <RaceSelect
        id="vod-search-race"
        name="race"
        label="Race (PoV)"
        value={race}
        onChange={setRace}
      />{" "}
      <RaceSelect
        id="vod-search-versus-race"
        name="raceVersus"
        label="Versus Race"
        value={raceVersus}
        onChange={setRaceVersus}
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
                setting={filter.minSetting}
              />{" "}
              <FilterInput
                id={`${filter.idRoot}-max`}
                name={`${filter.prefix}Max`}
                label="Max"
                max={filter.max}
                setting={filter.maxSetting}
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
          value={mapId}
          disabled={loadingMaps}
          aria-busy={loadingMaps}
          onChange={(event) => {
            setMapId(event.target.value);
          }}
        >
          <option value="">{loadingMaps ? "Loading…" : "All"}</option>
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
          checked={subOnly}
          onChange={(event) => {
            setSubOnly(event.target.checked);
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

/** The current season's 1v1 maps, loaded once `enabled`. */
function useCurrentMaps(enabled: boolean) {
  const client = useApiClient();
  const { applicationVersion } = useRuntimeConfig();
  const seasons = useQuery({
    ...seasonsQuery(client, applicationVersion),
    staleTime: Infinity,
    enabled,
  });
  const season = useMemo(() => {
    const ids = (seasons.data ?? []).flatMap((s) =>
      s.pulseSeasonId == null ? [] : [s.pulseSeasonId],
    );
    return ids.length === 0 ? null : Math.max(...ids);
  }, [seasons.data]);
  const maps = useQuery({
    ...current1v1MapsQuery(client, season ?? 0),
    staleTime: Infinity,
    enabled: enabled && season !== null,
  });
  return {
    data: maps.data,
    isError:
      seasons.isError || maps.isError || (seasons.isSuccess && season === null),
  };
}

interface RaceSelectProps {
  id: string;
  name: string;
  label: string;
  value: string;
  onChange: (value: "" | "TERRAN" | "PROTOSS" | "ZERG" | "RANDOM") => void;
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
          const parsed = VOD_SEARCH_RACE.codec.parse(event.target.value);
          if (parsed !== undefined) onChange(parsed);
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
  setting: Setting<string>;
}

function FilterInput({ id, name, label, max, setting }: FilterInputProps) {
  const [value, setValue] = useSettingState(setting);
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
          setValue(event.target.value);
        }}
      />
    </div>
  );
}
