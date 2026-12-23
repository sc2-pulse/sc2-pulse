// Joins complete class names; never build class names by concatenation.
export function classNames(
  ...classes: readonly (string | false | null | undefined)[]
): string {
  return classes.filter(Boolean).join(" ");
}
