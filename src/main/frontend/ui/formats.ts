import { useMemo } from "react";
import { getLanguage } from "../core/browser/environment";
import { createFormats, type Formats } from "../core/domain/format";

// Creating Intl formats is slow, and every row of a table uses them in several
// cells: components share the formats of a language.
const formatsByLanguage = new Map<string, Formats>();

function sharedFormats(language: string): Formats {
  let formats = formatsByLanguage.get(language);
  if (formats === undefined) {
    formats = createFormats({ locale: language });
    formatsByLanguage.set(language, formats);
  }
  return formats;
}

/** Number and date formats of the browser language (legacy Util formats). */
export function useFormats(): Formats {
  return useMemo(() => sharedFormats(getLanguage()), []);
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
