// Browser wiring of the settings store: localStorage plus change events of
// other tabs (`storage`).

import { migrateSettings } from "./migrations";
import { SettingsStore } from "./settingsStore";
import { browserLocalStorage } from "./storage";

/** Call once at startup. Migrates stored settings first. */
export function createBrowserSettingsStore(): SettingsStore {
  const storage = browserLocalStorage();
  migrateSettings(storage);
  const store = new SettingsStore(storage);
  window.addEventListener("storage", (event) => {
    store.notifyExternalChange(event.key ?? undefined);
  });
  return store;
}
