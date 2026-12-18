// A radio group filtered by a search input (legacy `.filtered-input-filter`
// + `.filtered-input-group`, `FormUtil`): the reveal view's players and the
// pro player form's countries.

/** An option of a filtered radio group. */
export interface FilteredOption<T> {
  readonly value: T;
  readonly label: string;
}

export interface FilteredSelection<T> {
  /** The search input's text. */
  readonly search: string;
  /** The checked option, one of the matching ones; null if none matches. */
  readonly selected: T | null;
  /** The matching options are shown, hidden after picking the only match. */
  readonly shown: boolean;
}

export function emptySelection<T>(): FilteredSelection<T> {
  return { search: "", selected: null, shown: false };
}

/**
 * Legacy `FormUtil.filterFormInputGroup`: options whose label contains the
 * search term, case-insensitive; none for an empty term. `trim`: the term
 * without surrounding whitespace (legacy `data-trim`).
 */
export function matchingOptions<T>(
  options: readonly FilteredOption<T>[],
  search: string,
  trim = false,
): readonly FilteredOption<T>[] {
  const term = (trim ? search.trim() : search).toLowerCase();
  if (term.length === 0) return [];
  return options.filter((option) => option.label.toLowerCase().includes(term));
}

/**
 * Legacy filter input: the checked option stays checked if it still matches,
 * the first match is checked otherwise.
 */
export function searchSelection<T>(
  selection: FilteredSelection<T>,
  options: readonly FilteredOption<T>[],
  search: string,
  trim = false,
): FilteredSelection<T> {
  const matches = matchingOptions(options, search, trim);
  const selected = matches.some((option) => option.value === selection.selected)
    ? selection.selected
    : (matches[0]?.value ?? null);
  return { search, selected, shown: matches.length > 0 };
}

/**
 * Legacy `FormUtil.setInputGroupFilterByValue`: the option's label becomes
 * the search, the option is checked; the options hide if it's the only match.
 * An unknown value leaves an empty search.
 */
export function pickSelection<T>(
  options: readonly FilteredOption<T>[],
  value: T | null,
  trim = false,
): FilteredSelection<T> {
  const option = options.find((candidate) => candidate.value === value);
  const search = option?.label ?? "";
  const matches = matchingOptions(options, search, trim);
  const picked = searchSelection(
    { search, selected: option?.value ?? null, shown: false },
    options,
    search,
    trim,
  );
  return { ...picked, shown: picked.shown && matches.length !== 1 };
}

/** Legacy `FormUtil.navigateInputGroupOptions`: the next or previous match. */
export function moveSelection<T>(
  selection: FilteredSelection<T>,
  options: readonly FilteredOption<T>[],
  down: boolean,
  trim = false,
): FilteredSelection<T> {
  const matches = matchingOptions(options, selection.search, trim);
  if (matches.length === 0) return selection;
  const index = matches.findIndex(
    (option) => option.value === selection.selected,
  );
  const next = down
    ? Math.min(index + 1, matches.length - 1)
    : Math.max(index - 1, 0);
  return { ...selection, selected: matches[next]?.value ?? null };
}
