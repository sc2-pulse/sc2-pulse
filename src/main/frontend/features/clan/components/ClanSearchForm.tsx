import { Fragment, useState, type ReactNode } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { REGION } from "../../../core/domain/enums";
import { useSettingsStore } from "../../../ui/settings";
import {
  clanSearchFields,
  clanSearchFilterErrors,
  submittedClanSearch,
  type ClanSearchField,
  type ClanSearchFields,
  type ClanSearchFilterPrefix,
  type ClanSearchParams,
} from "../model";
import { saveClanSearchField } from "../savedSearch";
import { searchKey } from "../urlQuery";

interface FilterDefinition {
  readonly prefix: ClanSearchFilterPrefix;
  /** Legacy element id prefix of the min/max inputs. */
  readonly idRoot: string;
  readonly label: ReactNode;
  readonly step: number;
}

// Legacy `fragments/search :: search-filter` inputs, in form order.
const FILTERS: readonly FilterDefinition[] = [
  {
    prefix: "activeMembers",
    idRoot: "clan-search-active-members",
    label: "Active members",
    step: 1,
  },
  {
    prefix: "avgRating",
    idRoot: "clan-search-avg-mmr",
    label: "Average MMR",
    step: 1,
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
  },
];
/** Legacy form data: a tag or name disables the other fields. */
function formSearch(fields: ClanSearchFields): ClanSearchParams {
  return submittedClanSearch(
    fields.tagOrName === ""
      ? Object.entries(fields)
      : [["tagOrName", fields.tagOrName]],
  );
}

export interface ClanSearchFormProps {
  /** The search of the route's URL; null if it's invalid. */
  search: ClanSearchParams | null;
  onSubmit: (params: ClanSearchParams) => void;
}

/**
 * Legacy `#form-search-clan`: the search of the URL. Fields the user changes
 * are saved for the tab's link; a tag or name disables the others.
 */
export function ClanSearchForm({ search, onSubmit }: ClanSearchFormProps) {
  const store = useSettingsStore();
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState(() => clanSearchFields(search));
  // Another search replaces the fields. Its pages keep unsubmitted changes, a
  // submitted tag or name keeps the disabled filters.
  const urlKey = search === null ? "" : searchKey(search);
  const [shownKey, setShownKey] = useState(urlKey);
  if (urlKey !== shownKey) {
    setShownKey(urlKey);
    if (urlKey !== searchKey(formSearch(fields)))
      setFields(clanSearchFields(search));
  }
  const change = (field: ClanSearchField, value: string) => {
    setFields({ ...fields, [field]: value });
    saveClanSearchField(store, field, value);
  };

  const disabled = fields.tagOrName !== "";
  return (
    <form
      id="form-search-clan"
      onSubmit={(event) => {
        event.preventDefault();
        // Disabled filters are checked too, like legacy.
        const errors = clanSearchFilterErrors(
          FILTERS.map(({ prefix }) => ({
            prefix,
            min: fields[`${prefix}Min`],
            max: fields[`${prefix}Max`],
          })),
        );
        setError(errors === "" ? null : errors);
        if (errors !== "") return;
        onSubmit(formSearch(fields));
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
                value={fields[`${filter.prefix}Min`]}
                onChange={change}
                disabled={disabled}
              />{" "}
              <FilterInput
                id={`${filter.idRoot}-max`}
                name={`${filter.prefix}Max`}
                label="Max"
                step={filter.step}
                value={fields[`${filter.prefix}Max`]}
                onChange={change}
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
          value={fields.region}
          disabled={disabled}
          onChange={(event) => {
            change("region", event.target.value);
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
          value={fields.sortBy}
          disabled={disabled}
          onChange={(event) => {
            change("sortBy", event.target.value);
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
          value={fields.tagOrName}
          onChange={(event) => {
            change("tagOrName", event.target.value);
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
  name: ClanSearchField;
  label: string;
  step: number;
  value: string;
  onChange: (field: ClanSearchField, value: string) => void;
  disabled: boolean;
}

function FilterInput({
  id,
  name,
  label,
  step,
  value,
  onChange,
  disabled,
}: FilterInputProps) {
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
          onChange(name, event.target.value);
        }}
      />
    </div>
  );
}
