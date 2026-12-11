import { useMemo } from "react";
import { getLanguage } from "../core/browser/environment";
import { createFormats, type Formats } from "../core/domain/format";

/** Number and date formats of the browser language (legacy Util formats). */
export function useFormats(): Formats {
  return useMemo(() => createFormats({ locale: getLanguage() }), []);
}

/**
 * Language names in the browser language (legacy `Util.LANGUAGE_NAMES`);
 * invalid codes are returned as is.
 */
export function useLanguageName(): (code: string) => string {
  return useMemo(() => {
    const names = new Intl.DisplayNames([getLanguage()], { type: "language" });
    return (code: string) => {
      try {
        return names.of(code) ?? code;
      } catch {
        return code;
      }
    };
  }, []);
}
