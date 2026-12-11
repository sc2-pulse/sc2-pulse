import { Fragment, useEffect, useState, type ReactNode } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { REGION } from "../../../core/domain/enums";
import {
  CLAN_SEARCH_ACTIVE_MEMBERS_MAX,
  CLAN_SEARCH_ACTIVE_MEMBERS_MIN,
  CLAN_SEARCH_AVG_MMR_MAX,
  CLAN_SEARCH_AVG_MMR_MIN,
  CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MAX,
  CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MIN,
  CLAN_SEARCH_REGION,
  CLAN_SEARCH_SORT_BY,
} from "../../../core/settings/keys";
import type { Setting } from "../../../core/settings/setting";
import {
  useSettingState,
  useSettingsStore,
  useSettingValues,
} from "../../../ui/settings";
import {
  clanSearchFilterErrors,
  submittedClanSearch,
  type ClanSearchFilterPrefix,
  type ClanSearchParams,
} from "../model";

interface FilterDefinition {
  readonly prefix: ClanSearchFilterPrefix;
  /** Legacy element id prefix of the min/max inputs. */
  readonly idRoot: string;
  readonly label: ReactNode;
  readonly step: number;
  readonly min: Setting<string>;
  readonly max: Setting<string>;
}

// Legacy `fragments/search :: search-filter` inputs, in form order. The
// settings keys are the legacy input ids.
const FILTERS: readonly FilterDefinition[] = [
  {
    prefix: "activeMembers",
    idRoot: "clan-search-active-members",
    label: "Active members",
    step: 1,
    min: CLAN_SEARCH_ACTIVE_MEMBERS_MIN,
    max: CLAN_SEARCH_ACTIVE_MEMBERS_MAX,
  },
  {
    prefix: "avgRating",
    idRoot: "clan-search-avg-mmr",
    label: "Average MMR",
    step: 1,
    min: CLAN_SEARCH_AVG_MMR_MIN,
    max: CLAN_SEARCH_AVG_MMR_MAX,
  },
  {
    prefix: "gamesPerActiveMemberPerDay",
    idRoot: "clan-search-games-per-active-member-per-day",
    label: (
      <>
        Games per active member
        <br /> per day
      </>
    ),
    step: 0.1,
    min: CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MIN,
    max: CLAN_SEARCH_GAMES_PER_ACTIVE_MEMBER_PER_DAY_MAX,
  },
];
const FILTER_SETTINGS: readonly Setting<string>[] = FILTERS.flatMap(
  (filter) => [filter.min, filter.max],
);
/** Request param names of {@link FILTER_SETTINGS}, in the same order. */
const FILTER_PARAMS: readonly string[] = FILTERS.flatMap((filter) => [
  `${filter.prefix}Min`,
  `${filter.prefix}Max`,
]);
/** Filter settings by request param name. */
const FILTER_PARAM_SETTINGS: ReadonlyMap<string, Setting<string>> = new Map(
  FILTERS.flatMap((filter) => [
    [`${filter.prefix}Min`, filter.min],
    [`${filter.prefix}Max`, filter.max],
  ]),
);

function shownTagOrName(formParams: string | null): string | null {
  return formParams === null
    ? null
    : new URLSearchParams(formParams).get("tagOrName");
}

export interface ClanSearchFormProps {
  /** The shown search; the form follows its fields (history restoration). */
  shown: ClanSearchParams | null;
  onSubmit: (params: ClanSearchParams) => void;
}

/**
 * Legacy `#form-search-clan`. Filters, region and order are saved settings,
 * like legacy `.serializable` inputs; a tag or name disables them.
 */
export function ClanSearchForm({ shown, onSubmit }: ClanSearchFormProps) {
  const store = useSettingsStore();
  const filterValues = useSettingValues(FILTER_SETTINGS);
  const [region, setRegion] = useSettingState(CLAN_SEARCH_REGION);
  const [sortBy, setSortBy] = useSettingState(CLAN_SEARCH_SORT_BY);
  const [error, setError] = useState<string | null>(null);

  // Legacy `FormUtil.setFormState`: a restored search sets the fields it
  // has. Pages of the same search keep unsubmitted edits.
  const shownFormParams = shown?.formParams ?? null;
  const [tagOrName, setTagOrName] = useState(
    () => shownTagOrName(shownFormParams) ?? "",
  );
  const [restoredFormParams, setRestoredFormParams] = useState(shownFormParams);
  if (shownFormParams !== restoredFormParams) {
    setRestoredFormParams(shownFormParams);
    const shownTag = shownTagOrName(shownFormParams);
    if (shownTag !== null) setTagOrName(shownTag);
  }
  useEffect(() => {
    if (shownFormParams === null) return;
    for (const [name, value] of new URLSearchParams(shownFormParams)) {
      if (name === "region") {
        const valid = CLAN_SEARCH_REGION.codec.parse(value);
        if (valid !== undefined) store.set(CLAN_SEARCH_REGION, valid);
      } else {
        const setting = FILTER_PARAM_SETTINGS.get(name);
        if (setting !== undefined) store.set(setting, value);
      }
    }
  }, [shownFormParams, store]);

  const disabled = tagOrName !== "";
  return (
    <form
      id="form-search-clan"
      onSubmit={(event) => {
        event.preventDefault();
        // Disabled filters are checked too, like legacy.
        const errors = clanSearchFilterErrors(
          FILTERS.map((filter, i) => ({
            prefix: filter.prefix,
            min: filterValues[i * 2] ?? "",
            max: filterValues[i * 2 + 1] ?? "",
          })),
        );
        setError(errors === "" ? null : errors);
        if (errors !== "") return;
        // The legacy form data: a tag or name disables the other fields.
        const fields: readonly (readonly [string, string])[] = disabled
          ? [["tagOrName", tagOrName]]
          : [
              ...FILTER_PARAMS.map(
                (name, i) => [name, filterValues[i] ?? ""] as const,
              ),
              ["region", region],
              ["sortBy", sortBy],
              ["tagOrName", tagOrName],
            ];
        onSubmit(submittedClanSearch(fields));
      }}
    >
      {/* Spaces between inline blocks as in the legacy markup. */}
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
                step={filter.step}
                setting={filter.min}
                disabled={disabled}
              />{" "}
              <FilterInput
                id={`${filter.idRoot}-max`}
                name={`${filter.prefix}Max`}
                label="Max"
                step={filter.step}
                setting={filter.max}
                disabled={disabled}
              />
            </div>
          </Fragment>
        ))}
      </div>{" "}
      <div className="form-group d-inline-block mr-2">
        <label htmlFor="clan-search-region">Region</label>
        <select
          id="clan-search-region"
          className="form-control"
          name="region"
          value={region}
          disabled={disabled}
          onChange={(event) => {
            const value = CLAN_SEARCH_REGION.codec.parse(event.target.value);
            if (value !== undefined) setRegion(value);
          }}
        >
          <option value="">All</option>
          {Object.values(REGION).map((option) => (
            <option key={option.fullName} value={option.fullName}>
              {SERVER_CONSTANTS.regionNames[option.fullName]}
            </option>
          ))}
        </select>
      </div>{" "}
      <div className="form-group d-inline-block mr-2">
        <label htmlFor="clan-search-sort-by">Order by</label>
        <select
          id="clan-search-sort-by"
          className="form-control"
          name="sortBy"
          required
          value={sortBy}
          disabled={disabled}
          onChange={(event) => {
            const value = CLAN_SEARCH_SORT_BY.codec.parse(event.target.value);
            if (value !== undefined) setSortBy(value);
          }}
        >
          {SERVER_CONSTANTS.clanCursors.map((cursor) => (
            <option key={cursor.field} value={cursor.field}>
              {cursor.name}
            </option>
          ))}
        </select>
      </div>{" "}
      <div className="form-group d-inline-block mr-2">
        <label htmlFor="clan-search-tag-name">
          <strong>OR</strong> tag/name
        </label>
        <input
          id="clan-search-tag-name"
          className="form-control"
          name="tagOrName"
          type="search"
          value={tagOrName}
          onChange={(event) => {
            setTagOrName(event.target.value);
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
      <button className="btn btn-primary mb-3 align-bottom" type="submit">
        <span>Find</span>
      </button>
    </form>
  );
}

interface FilterInputProps {
  id: string;
  name: string;
  label: string;
  step: number;
  setting: Setting<string>;
  disabled: boolean;
}

function FilterInput({
  id,
  name,
  label,
  step,
  setting,
  disabled,
}: FilterInputProps) {
  const [value, setValue] = useSettingState(setting);
  return (
    <div className="form-group d-inline-block">
      <label htmlFor={id}>{label}</label>
      <input
        type="number"
        min={SERVER_CONSTANTS.clanMinAdditionalCursorFilter}
        max={SERVER_CONSTANTS.clanMaxAdditionalCursorFilter}
        step={step}
        className="form-control"
        id={id}
        name={name}
        value={value}
        disabled={disabled}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
    </div>
  );
}
