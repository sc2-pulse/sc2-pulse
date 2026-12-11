import { useMemo, useSyncExternalStore } from "react";
import { getPreferredLanguages } from "../core/browser/environment";

const SEPARATOR = ",";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("languagechange", onChange);
  return () => {
    window.removeEventListener("languagechange", onChange);
  };
}

// A string snapshot keeps its identity while the languages don't change.
function languagesSnapshot(): string {
  return getPreferredLanguages().join(SEPARATOR);
}

/** The browser's languages, most preferred first; none on the server. */
export function usePreferredLanguages(): readonly string[] {
  const languages = useSyncExternalStore(
    subscribe,
    languagesSnapshot,
    () => "",
  );
  return useMemo(
    () => (languages === "" ? [] : languages.split(SEPARATOR)),
    [languages],
  );
}
