// Browser wiring of the settings store: localStorage plus change events of
// other tabs (`storage`) and of legacy code (`sc2pulse:settingschange`).

import { migrateSettings } from "./migrations";
import { SETTINGS_CHANGE_EVENT, SettingsStore } from "./settingsStore";
import { browserLocalStorage } from "./storage";

function eventKey(event: Event): string | undefined {
  if (event instanceof StorageEvent) return event.key ?? undefined;
  if (event instanceof CustomEvent && typeof event.detail === "string")
    return event.detail;
  return undefined;
}

/** Call once at startup. Migrates stored settings first. */
export function createBrowserSettingsStore(): SettingsStore {
  const storage = browserLocalStorage();
  migrateSettings(storage);
  let announcing = false;
  const store = new SettingsStore(storage, {
    // Legacy readers of the keys React writes react to the same event
    // (plan §7.4). REMOVE WHEN: Phase 7 (legacy removal).
    onWrite: (key) => {
      announcing = true;
      try {
        window.dispatchEvent(
          new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: key }),
        );
      } finally {
        announcing = false;
      }
    },
  });
  const onChange = (event: Event) => {
    if (!announcing) store.notifyExternalChange(eventKey(event));
  };
  window.addEventListener("storage", onChange);
  window.addEventListener(SETTINGS_CHANGE_EVENT, onChange);
  return store;
}
