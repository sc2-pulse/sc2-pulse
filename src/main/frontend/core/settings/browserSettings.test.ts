import { afterEach, describe, expect, it, vi } from "vitest";
import { createBrowserSettingsStore } from "./browserSettings";
import { CHEATERS_VISIBLE } from "./keys";
import { SETTINGS_VERSION, SETTINGS_VERSION_KEY } from "./migrations";
import { SETTINGS_CHANGE_EVENT } from "./settingsStore";

describe("createBrowserSettingsStore", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("migrates localStorage", () => {
    localStorage.setItem("stats-match-up-type", "old");
    createBrowserSettingsStore();
    expect(localStorage.getItem("stats-match-up-type")).toBeNull();
    expect(localStorage.getItem(SETTINGS_VERSION_KEY)).toBe(SETTINGS_VERSION);
  });

  it("notifies of other tabs' and legacy writes", () => {
    const listener = vi.fn();
    createBrowserSettingsStore().subscribe(listener);

    window.dispatchEvent(new StorageEvent("storage", { key: "theme-dark" }));
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    window.dispatchEvent(
      new CustomEvent(SETTINGS_CHANGE_EVENT, { detail: "cheaters-visible" }),
    );
    window.dispatchEvent(new Event(SETTINGS_CHANGE_EVENT));

    expect(listener.mock.calls).toEqual([
      ["theme-dark"],
      [undefined],
      ["cheaters-visible"],
      [undefined],
    ]);
  });

  it("announces its writes to legacy code once", () => {
    const store = createBrowserSettingsStore();
    const storeListener = vi.fn();
    const announced: unknown[] = [];
    const legacyListener = (event: Event) => {
      if (event instanceof CustomEvent) announced.push(event.detail);
    };
    store.subscribe(storeListener);
    window.addEventListener(SETTINGS_CHANGE_EVENT, legacyListener);

    store.set(CHEATERS_VISIBLE, true);
    store.remove(CHEATERS_VISIBLE);
    window.removeEventListener(SETTINGS_CHANGE_EVENT, legacyListener);

    expect(announced).toEqual(["cheaters-visible", "cheaters-visible"]);
    expect(storeListener.mock.calls).toEqual([
      ["cheaters-visible"],
      ["cheaters-visible"],
    ]);
  });
});
