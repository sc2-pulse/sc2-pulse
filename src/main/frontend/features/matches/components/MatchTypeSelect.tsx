import type { MatchType } from "../../../core/queries/matches";

// `BaseMatch.MatchType` values with their names; the name, else the value.
const MATCH_TYPE_OPTIONS: readonly (readonly [MatchType, string])[] = [
  ["_1V1", "1v1"],
  ["_2V2", "2v2"],
  ["_3V3", "3v3"],
  ["_4V4", "4v4"],
  ["ARCHON", "archon"],
  ["COOP", "coop"],
  ["CUSTOM", "custom"],
  ["UNKNOWN", "UNKNOWN"],
];

export interface MatchTypeSelectProps {
  /** Legacy id suffix, e.g. "-versus": `#matches-type-versus`. */
  suffix: string;
  /** "all" or a match type. */
  value: string;
  onChange: (value: string) => void;
}

export function MatchTypeSelect({
  suffix,
  value,
  onChange,
}: MatchTypeSelectProps) {
  return (
    <div className="form-group mb-3">
      <label htmlFor={`matches-type${suffix}`}>Type</label>
      <select
        id={`matches-type${suffix}`}
        name="matches-type"
        className="form-control mx-sm-3"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        <option value="all">all</option>
        {MATCH_TYPE_OPTIONS.map(([type, name]) => (
          <option key={type} value={type}>
            {name}
          </option>
        ))}
      </select>
    </div>
  );
}
