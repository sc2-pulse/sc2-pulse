import { useMemo } from "react";
import { getLanguage } from "../core/browser/environment";
import { createFormats, type Formats } from "../core/domain/format";

/** Number and date formats of the browser language (legacy Util formats). */
export function useFormats(): Formats {
  return useMemo(() => createFormats({ locale: getLanguage() }), []);
}
