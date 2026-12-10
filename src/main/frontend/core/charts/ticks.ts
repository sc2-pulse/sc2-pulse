/**
 * Category tick text: the part in the last parentheses of a label, the whole
 * label otherwise (legacy ChartUtil x tick callback).
 */
export function categoryTickText(label: string): string {
  const start = label.lastIndexOf("(");
  const end = label.lastIndexOf(")");
  return start === -1 || end === -1 || start > end
    ? label
    : label.substring(start + 1, end);
}
