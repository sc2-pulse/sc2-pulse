// Collection helpers ported from legacy Util.js.

export function groupBy<T, K>(
  items: Iterable<T>,
  keyGetter: (item: T) => K,
): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyGetter(item);
    const group = groups.get(key);
    if (group === undefined) groups.set(key, [item]);
    else group.push(item);
  }
  return groups;
}

export interface ObjectGroup<T> {
  [pathPart: string]: ObjectGroup<T> | T[] | undefined;
  values?: T[];
}

/**
 * Groups items into a tree keyed by path parts. Items end up in the `values`
 * array of their path's node.
 */
export function groupByObject<T>(
  items: Iterable<T>,
  pathGetter: (item: T) => readonly (string | number)[],
): ObjectGroup<T> {
  const root: ObjectGroup<T> = {};
  for (const item of items) {
    let node = root;
    for (const pathPart of pathGetter(item)) {
      const next = node[pathPart];
      if (next === undefined || Array.isArray(next)) {
        const created: ObjectGroup<T> = {};
        node[pathPart] = created;
        node = created;
      } else {
        node = next;
      }
    }
    (node.values ??= []).push(item);
  }
  return root;
}

export function toMap<T, K>(
  items: Iterable<T>,
  keyMapper: (item: T) => K,
): Map<K, T>;
export function toMap<T, K, V>(
  items: Iterable<T>,
  keyMapper: (item: T) => K,
  valueMapper: (item: T) => V,
): Map<K, V>;
export function toMap<T, K, V>(
  items: Iterable<T>,
  keyMapper: (item: T) => K,
  valueMapper?: (item: T) => V,
): Map<K, T | V> {
  const map = new Map<K, T | V>();
  for (const item of items)
    map.set(keyMapper(item), valueMapper ? valueMapper(item) : item);
  return map;
}

export function mapToUrlSearchParams(
  map:
    | ReadonlyMap<string, Iterable<string>>
    | Readonly<Record<string, Iterable<string>>>,
): URLSearchParams {
  const params = new URLSearchParams();
  const entries: Iterable<[string, Iterable<string>]> = isReadonlyMap(map)
    ? map.entries()
    : Object.entries(map);
  for (const [key, values] of entries)
    for (const value of values) params.append(key, value);
  return params;
}

function isReadonlyMap<K, V>(value: unknown): value is ReadonlyMap<K, V> {
  return value instanceof Map;
}

function isUnknownArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

export function addParams(
  params: URLSearchParams,
  name: string,
  values: Iterable<string | number> | null | undefined,
): void {
  if (!values) return;
  for (const value of values) params.append(name, String(value));
}

export function deleteSearchParams(
  params: URLSearchParams,
  names: readonly string[] = ["type", "m"],
): URLSearchParams {
  for (const name of names) params.delete(name);
  return params;
}

export type NumericRecord = Record<string, number | null | undefined>;
export type SummedRecord = Record<string, number | null>;

/**
 * Sums numeric properties. A property stays null only if there is nothing to
 * add; nulls add as 0 and missing values make the sum NaN (legacy semantics).
 */
export function addObjects(
  objects: readonly NumericRecord[],
  propertyNames: readonly string[] = Object.keys(objects[0] ?? {}),
): SummedRecord {
  const sum: SummedRecord = {};
  for (const name of propertyNames) sum[name] = null;
  for (const obj of objects)
    for (const name of propertyNames)
      sum[name] = Number(sum[name]) + Number(obj[name]);
  return sum;
}

/** Sums each column of a 2D array; missing cells count as nulls. */
export function addObjectColumns(
  rows: readonly (readonly (NumericRecord | null | undefined)[])[],
  propertyNames?: readonly string[],
): SummedRecord[] {
  const firstRow = rows[0];
  if (firstRow === undefined) return [];

  const names = propertyNames ?? Object.keys(firstRow[0] ?? {});
  const emptyObject: NumericRecord = {};
  for (const name of names) emptyObject[name] = null;
  return Array.from(firstRow, (_, i) =>
    addObjects(
      rows.map((row) => row[i] ?? emptyObject),
      names,
    ),
  );
}

/** Sums every `factor` consecutive objects into one. */
export function mergeObjects(
  objects: readonly NumericRecord[],
  propertyNames: readonly string[],
  factor: number,
): SummedRecord[] {
  return Array.from({ length: Math.ceil(objects.length / factor) }, (_, i) =>
    addObjects(objects.slice(i * factor, i * factor + factor), propertyNames),
  );
}

export function emptyClone(src: object): Record<string, null> {
  return Object.fromEntries(Object.keys(src).map((key) => [key, null]));
}

/**
 * Merges `src` into `dest`: arrays are concatenated, objects are shallowly
 * merged into the existing destination object, other values replace the
 * destination value.
 */
export function concatObject(
  src: Readonly<Record<string, unknown>>,
  dest: Record<string, unknown>,
): void {
  for (const [name, value] of Object.entries(src)) {
    const current = dest[name];
    if (isUnknownArray(value)) {
      dest[name] = isUnknownArray(current)
        ? current.concat(value)
        : value.slice();
    } else if (typeof value === "object" && value !== null) {
      if (typeof current === "object" && current !== null)
        Object.assign(current, value);
      else dest[name] = { ...value };
    } else {
      dest[name] = value;
    }
  }
}

/** Adds the entries of `src` maps and arrays to the same `dest` properties. */
export function addAllCollections<D extends Record<string, unknown>>(
  src: Readonly<Record<string, unknown>>,
  dest: D,
): D {
  const target: Record<string, unknown> = dest;
  for (const [key, value] of Object.entries(src)) {
    const current = target[key];
    if (value instanceof Map) {
      const map =
        current instanceof Map ? current : new Map<unknown, unknown>();
      for (const [mapKey, mapValue] of value) map.set(mapKey, mapValue);
      target[key] = map;
    } else if (Array.isArray(value)) {
      target[key] = (Array.isArray(current) ? current : []).concat(value);
    }
  }
  return dest;
}

/** Replaces every non-null primitive value in place, recursively. */
export function forObjectValues<T extends object>(
  obj: T,
  mapper: (value: unknown) => unknown,
): T {
  const target = obj as Record<string, unknown>;
  for (const [key, value] of Object.entries(target)) {
    if (value == null) continue;

    if (typeof value === "object") forObjectValues(value, mapper);
    else target[key] = mapper(value);
  }
  return obj;
}

/** Consecutive slices of at most `size` items (legacy API batches). */
export function chunks<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    result.push(items.slice(i, i + size));
  return result;
}
