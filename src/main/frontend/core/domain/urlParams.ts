// URL parameter validation. Rule (decision log 2026-12-11): invalid values of
// known parameters fail loudly, unknown parameters are ignored, a missing
// parameter may have a default.

import { z } from "zod";
import { findEnumOfFullName } from "./enumUtil";

/** A rejected parameter: its value, or null if it's missing. */
export type InvalidUrlParam = readonly [name: string, value: string | null];

/** Known URL parameters with invalid values; the message names them. */
export class InvalidUrlParamsError extends Error {
  readonly params: readonly InvalidUrlParam[];

  constructor(params: readonly InvalidUrlParam[]) {
    super(
      `Invalid parameters: ${params
        .map(([name, value]) =>
          value === null ? `${name} (missing)` : `${name}=${value}`,
        )
        .join(", ")}`,
    );
    this.name = "InvalidUrlParamsError";
    this.params = params;
  }
}

export interface ParseUrlParamsOptions {
  /** Repeatable parameters: always arrays, empty if missing. */
  readonly arrays?: readonly string[];
}

/**
 * The schema's parameters of `search`. Values are strings; a repeated known
 * parameter is an array, which a string schema rejects. Other parameters are
 * ignored.
 *
 * @throws InvalidUrlParamsError naming the parameters the schema rejects:
 * the rejected values of an array, every value otherwise
 */
export function parseUrlParams<S extends z.ZodObject>(
  schema: S,
  search: URLSearchParams,
  { arrays = [] }: ParseUrlParamsOptions = {},
): z.output<S> {
  const input: Record<string, string | string[]> = {};
  for (const name of Object.keys(schema.shape)) {
    const values = search.getAll(name);
    const [first] = values;
    if (arrays.includes(name) || values.length > 1) input[name] = values;
    else if (first !== undefined) input[name] = first;
  }
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  // Rejected value indexes per parameter; null for every value.
  const rejected = new Map<string, Set<number> | null>();
  for (const { path } of result.error.issues) {
    const [name, index] = path;
    if (typeof name !== "string") continue;
    const indexes = rejected.get(name);
    if (typeof index === "number" && indexes !== null)
      rejected.set(name, (indexes ?? new Set()).add(index));
    else rejected.set(name, null);
  }
  throw new InvalidUrlParamsError(
    [...rejected].flatMap(([name, indexes]): InvalidUrlParam[] => {
      const values = search.getAll(name);
      if (values.length === 0) return [[name, null]];
      return values
        .filter((_, index) => indexes?.has(index) ?? true)
        .map((value) => [name, value]);
    }),
  );
}

/** A non-negative integer parameter. */
export const integerParam = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .refine(Number.isSafeInteger);

/** A non-negative integer the server stores as a Java int. */
export const int32Param = integerParam.refine((value) => value <= 2147483647);

const DECIMAL = /^(-?)(\d*)(?:\.(\d*))?(?:[eE]([-+]?\d+))?$/;
/** Zeros an exponent may add; more keeps the value as given. */
const DECIMAL_ZEROS_MAX = 100;

/**
 * A decimal's exact value in plain notation without redundant zeros, "0" for
 * zero (Java `BigDecimal#stripTrailingZeros().toPlainString()`, the server's
 * canonical URLs). A value whose plain notation would need more than 100
 * zeros stays as given.
 *
 * @param value an HTML valid floating-point number
 */
export function normalizeDecimal(value: string): string {
  const match = DECIMAL.exec(value);
  if (match === null) throw new TypeError(`Not a decimal: ${value}`);
  const [, sign = "", integer = "", fraction = "", exponent = "0"] = match;
  const significant = (integer + fraction).replace(/^0+/, "");
  if (significant === "") return "0";
  const digits = significant.replace(/0+$/, "");
  // value = digits * 10^-scale
  const scale =
    fraction.length - Number(exponent) - (significant.length - digits.length);
  if (scale < -DECIMAL_ZEROS_MAX || scale - digits.length > DECIMAL_ZEROS_MAX)
    return value;
  let plain: string;
  if (scale <= 0) plain = digits + "0".repeat(-scale);
  else if (scale < digits.length)
    plain = `${digits.slice(0, digits.length - scale)}.${digits.slice(digits.length - scale)}`;
  else plain = `0.${"0".repeat(scale - digits.length)}${digits}`;
  return sign + plain;
}

/** An enum value's full name, any case (like legacy `enumOfFullName`). */
export function fullNameParam<V extends { readonly fullName: string }>(
  enumObj: Readonly<Record<string, V>>,
) {
  return z.string().transform((value, context): V["fullName"] => {
    const found = findEnumOfFullName(value, enumObj);
    if (found !== undefined) return found.fullName;
    context.addIssue({ code: "custom", message: "unknown value" });
    return z.NEVER;
  });
}
