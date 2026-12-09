// ISO date parsing ported from legacy Util.js.

export const ISO_DATE_STRING_LENGTH = 10;

/** "2020-01-31" -> local midnight of that day (not UTC like `new Date`). */
export function parseIsoDate(str: string): Date {
  const [year, month, day] = str.split("-").map(Number);
  // Month index is 0-based, day is 1-based.
  return new Date(year ?? NaN, (month ?? NaN) - 1, day ?? NaN);
}

export function parseIsoDateTime(str: string): Date {
  return new Date(str);
}

export function parseIsoDateOrDateTime(str: string): Date {
  return str.length === ISO_DATE_STRING_LENGTH
    ? parseIsoDate(str)
    : parseIsoDateTime(str);
}
