import { describe, expect, it, vi } from "vitest";
import {
  BOOLEAN_CODEC,
  defineSetting,
  INTEGER_CODEC,
  MULTI_VALUE_CODEC,
} from "./setting";
import { SettingsStore } from "./settingsStore";
import { MemoryStorage } from "./storage";

const VISIBLE = defineSetting("cheaters-visible", BOOLEAN_CODEC, false);
const HEIGHT = defineSetting("chart-height", INTEGER_CODEC, 75);
const LEAGUES = defineSetting("leagues", MULTI_VALUE_CODEC, ["6,0"]);

describe("SettingsStore", () => {
  it.each<[string | null, number]>([
    [null, 75],
    ["120", 120],
    ["12px", 12],
    ["abc", 75],
    ["", 75],
  ])("reads %j as %d", (raw, expected) => {
    const storage = new MemoryStorage(
      raw === null ? {} : { [HEIGHT.key]: raw },
    );
    expect(new SettingsStore(storage).get(HEIGHT)).toBe(expected);
  });

  it.each<[string, boolean]>([
    ["true", true],
    ["false", false],
    ["TRUE", false],
  ])('reads boolean %j as %s, like legacy `=== "true"`', (raw, expected) => {
    const store = new SettingsStore(new MemoryStorage({ [VISIBLE.key]: raw }));
    expect(store.get(VISIBLE)).toBe(expected);
  });

  it("writes legacy formats", () => {
    const storage = new MemoryStorage();
    const store = new SettingsStore(storage);
    store.set(VISIBLE, true);
    store.set(HEIGHT, 90);
    store.set(LEAGUES, ["6,0", "5,0"]);
    expect(storage.entries()).toEqual({
      [VISIBLE.key]: "true",
      [HEIGHT.key]: "90",
      [LEAGUES.key]: "6,0\t5,0",
    });
  });

  it("keeps the identity of unchanged values and sees outside writes", () => {
    const storage = new MemoryStorage({ [LEAGUES.key]: "6,0\t5,0" });
    const store = new SettingsStore(storage);
    const first = store.get(LEAGUES);
    expect(store.get(LEAGUES)).toBe(first);

    storage.setItem(LEAGUES.key, "4,0");
    expect(store.get(LEAGUES)).toEqual(["4,0"]);

    storage.removeItem(LEAGUES.key);
    expect(store.get(LEAGUES)).toBe(LEAGUES.defaultValue);
  });

  it("notifies listeners of own and external changes until unsubscribed", () => {
    const store = new SettingsStore(new MemoryStorage());
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.set(VISIBLE, true);
    store.remove(VISIBLE);
    store.notifyExternalChange();
    unsubscribe();
    store.set(VISIBLE, false);

    expect(listener.mock.calls).toEqual([
      [VISIBLE.key],
      [VISIBLE.key],
      [undefined],
    ]);
  });
});
