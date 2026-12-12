// URL helpers ported from legacy Util.js.

import { encodeSpace } from "./strings";

/** Query params of a link's href (legacy `Util.getHrefUrlSearchParams`). */
export function getHrefUrlSearchParams(href: string): URLSearchParams {
  const paramIx = href.indexOf("?");
  if (paramIx === -1) return new URLSearchParams();

  const hashIx = href.indexOf("#");
  return new URLSearchParams(
    href.substring(paramIx, hashIx > 0 ? hashIx : href.length),
  );
}

/** A form's string fields, in form order; files are skipped. */
export function formDataParams(formData: FormData): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of formData.entries())
    if (typeof value === "string") params.append(name, value);
  return params;
}

/** Form-urlencoded string values; files are skipped (legacy encoding). */
export function urlencodeFormData(formData: FormData): string {
  const pairs: string[] = [];
  for (const [name, value] of formData.entries())
    if (typeof value === "string")
      pairs.push(encodeSpace(name) + "=" + encodeSpace(value));
  return pairs.join("&");
}
