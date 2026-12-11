// URL parameter validation. Rule (decision log 2026-12-11): invalid values of
// known parameters fail loudly, unknown parameters are ignored, a missing
// parameter may have a default.

import type { z } from "zod";

/** Known URL parameters with invalid values; the message names them. */
export class InvalidUrlParamsError extends Error {
  readonly params: readonly (readonly [string, string])[];

  constructor(params: readonly (readonly [string, string])[]) {
    super(
      `Invalid parameters: ${params
        .map(([name, value]) => `${name}=${value}`)
        .join(", ")}`,
    );
    this.name = "InvalidUrlParamsError";
    this.params = params;
  }
}

/**
 * The schema's parameters of `search`. Values are strings; a repeated known
 * parameter is an array, which a string schema rejects. Other parameters are
 * ignored.
 *
 * @throws InvalidUrlParamsError naming the parameters the schema rejects
 */
export function parseUrlParams<S extends z.ZodObject>(
  schema: S,
  search: URLSearchParams,
): z.output<S> {
  const input: Record<string, string | string[]> = {};
  for (const name of Object.keys(schema.shape)) {
    const values = search.getAll(name);
    const [first] = values;
    if (values.length > 1) input[name] = values;
    else if (first !== undefined) input[name] = first;
  }
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const names = new Set(
    result.error.issues.flatMap((issue) =>
      typeof issue.path[0] === "string" ? [issue.path[0]] : [],
    ),
  );
  throw new InvalidUrlParamsError(
    [...names].flatMap((name) =>
      search.getAll(name).map((value) => [name, value] as const),
    ),
  );
}
