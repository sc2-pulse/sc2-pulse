import { classNames } from "../../../ui/classNames";
import type { FilteredOption, FilteredSelection } from "../selection";

export interface FilteredOptionsProps<T extends number | string> {
  id: string;
  /** The radios' name. */
  name: string;
  /** Radio ids are `<idPrefix><value>`. */
  idPrefix: string;
  matches: readonly FilteredOption<T>[];
  selection: FilteredSelection<T>;
  onPick: (value: T) => void;
}

/**
 * The radios of a filtered input group (legacy `.filtered-input-group`): the
 * options matching the search; hidden without matches or once the only match
 * is picked.
 */
export function FilteredOptions<T extends number | string>({
  id,
  name,
  idPrefix,
  matches,
  selection,
  onPick,
}: FilteredOptionsProps<T>) {
  return (
    <div className={classNames(!selection.shown && "d-none")} id={id}>
      {matches.map(({ value, label }) => {
        const inputId = `${idPrefix}${String(value)}`;
        return (
          <div key={value} className="form-check mb-3">
            <input
              id={inputId}
              type="radio"
              name={name}
              value={value}
              checked={selection.selected === value}
              onChange={() => {
                onPick(value);
              }}
            />{" "}
            <label className="form-check-label" htmlFor={inputId}>
              {label}
            </label>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Legacy `FormUtil.onFormInputGroupFilterKeyDown`: arrows move the checked
 * match, Enter picks it (and doesn't submit).
 */
export function filteredInputKeyDown<T>(
  selection: FilteredSelection<T>,
  move: (down: boolean) => void,
  pick: (value: T) => void,
) {
  return (event: { key: string; preventDefault: () => void }) => {
    switch (event.key) {
      case "ArrowDown":
        move(true);
        break;
      case "ArrowUp":
        move(false);
        break;
      case "Enter":
        event.preventDefault();
        if (selection.selected !== null) pick(selection.selected);
        break;
    }
  };
}
