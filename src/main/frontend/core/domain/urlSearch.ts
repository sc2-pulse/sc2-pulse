// The router's search serialization: plain form encoding (decision log
// 2026-12-19), not the router's JSON default. URLs are a public contract
// (legacy links, sitemap, Discord) with repeated keys for multiple values
// (`region=US&region=EU`), and every value is flat. Routes keep the raw
// strings; the features' schemas validate them (plan §6.3).

/** A parsed query: a repeated key is an array of its values, in order. */
export type UrlSearch = Readonly<Record<string, string | readonly string[]>>;

/** The query of `params`, keys in their first occurrence order. */
export function urlSearchOf(params: URLSearchParams): UrlSearch {
  const search: Record<string, string | string[]> = {};
  for (const name of new Set(params.keys())) {
    const values = params.getAll(name);
    const [first] = values;
    search[name] = values.length === 1 && first !== undefined ? first : values;
  }
  return search;
}

/** `?a=1&b=2` or `a=1&b=2` (the router passes both forms). */
export function parseUrlSearch(searchStr: string): UrlSearch {
  return urlSearchOf(new URLSearchParams(searchStr));
}

function appendValue(
  params: URLSearchParams,
  name: string,
  value: unknown,
): void {
  if (value === undefined) return;
  if (typeof value !== "string")
    throw new TypeError(
      `Search parameter ${name} must be a string or a string array`,
    );
  params.append(name, value);
}

/**
 * Form-encoded parameters of `search`, in key order; arrays become repeated
 * keys, `undefined` leaves a key out.
 *
 * @throws TypeError for other values: callers build the search from the
 * features' URL writers, which produce strings only
 */
export function urlSearchParamsOf(
  search: Readonly<Record<string, unknown>>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(search)) {
    if (Array.isArray(value)) {
      for (const item of value as readonly unknown[])
        appendValue(params, name, item);
    } else {
      appendValue(params, name, value);
    }
  }
  return params;
}

/** `?a=1&b=2`, or "" for an empty search, like the router's default. */
export function stringifyUrlSearch(
  search: Readonly<Record<string, unknown>>,
): string {
  const searchStr = urlSearchParamsOf(search).toString();
  return searchStr === "" ? "" : `?${searchStr}`;
}
