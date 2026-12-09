// String helpers ported from legacy Util.js.

export function kebabCaseToCamelCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/(-[a-z])/g, (group) => group.toUpperCase().replace("-", ""));
}

export function camelCaseToKebabCase(str: string): string {
  return str.replace(
    /[A-Z]+(?![a-z])|[A-Z]/g,
    (match, offset: number) => (offset ? "-" : "") + match.toLowerCase(),
  );
}

export function snakeCaseToCamelCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/[-_][a-z]/g, (group) => group.slice(-1).toUpperCase());
}

export function translateUnderscore(str: string): string {
  return str.replace(/_/g, " ").trim();
}

/** Pads `str` with `tail` to the length of the longest of `strs`. */
export function addStringTail(
  str: string,
  strs: readonly string[],
  tail: string,
): string {
  const maxLength = Math.max(...strs.map((s) => s.length));
  return str + tail.repeat(Math.max(0, maxLength - str.length));
}

/** `application/x-www-form-urlencoded` component encoding. */
export function encodeSpace(str: string): string {
  return encodeURIComponent(str).replace(/%20/g, "+");
}

/** Two-letter ISO 3166 country code to its flag emoji. */
export function countryCodeToEmoji(iso: string): string {
  const REGIONAL_INDICATOR_OFFSET = 127397;
  return String.fromCodePoint(
    ...Array.from(
      iso,
      (c) => (c.codePointAt(0) ?? 0) + REGIONAL_INDICATOR_OFFSET,
    ),
  );
}
