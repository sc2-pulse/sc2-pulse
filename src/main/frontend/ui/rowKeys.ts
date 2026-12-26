import type { Key } from "react";

/**
 * The React keys of a table's rows, by item:
 * - ids by default: rows follow their items when single ones are added, removed
 * or moved.
 * - `reuseRows`: the positions in the loaded list. Other items update the rows
 * in place instead of replacing them, which is faster if all of them change at
 * once (a page, another search). Focus and an open popover stay with the row.
 *
 * @param loaded the items before the table sorts them: sorting then moves the
 * rows instead of rewriting them
 */
export function rowKeys<T>(
  loaded: readonly T[],
  idOf: (item: T) => number | null | undefined,
  reuseRows: boolean,
): ReadonlyMap<T, Key> {
  return new Map(
    loaded.map((item, index) => [
      item,
      // Ids are never null in practice; the index is a fallback.
      reuseRows ? index : (idOf(item) ?? `index-${String(index)}`),
    ]),
  );
}
