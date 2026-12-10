import { describe, expect, it } from "vitest";
import { CHART_HEIGHT_GROUP } from "./keys";
import {
  defineRadioGroup,
  readRadioGroup,
  writeRadioGroup,
} from "./radioGroup";
import { BOOLEAN_CODEC, defineSetting } from "./setting";
import { SettingsStore } from "./settingsStore";
import { MemoryStorage } from "./storage";

describe("radio groups", () => {
  it.each<[Record<string, string>, string]>([
    [{}, "medium"],
    [{ "chart-height-low": "true" }, "low"],
    [{ "chart-height-medium": "true", "chart-height-low": "true" }, "low"],
    [{ "chart-height-high": "true", "chart-height-low": "true" }, "high"],
    [
      { "chart-height-high": "false", "chart-height-medium": "false" },
      "medium",
    ],
  ])("reads %j as %s, like legacy readers", (stored, expected) => {
    const store = new SettingsStore(new MemoryStorage(stored));
    expect(readRadioGroup(CHART_HEIGHT_GROUP, store)).toBe(expected);
  });

  it("writes every radio in form order, like legacy radios", () => {
    const storage = new MemoryStorage();
    const keys: (string | undefined)[] = [];
    const store = new SettingsStore(storage, {
      onWrite: (key) => keys.push(key),
    });

    writeRadioGroup(CHART_HEIGHT_GROUP, store, "low");

    expect(keys).toEqual([
      "chart-height-high",
      "chart-height-medium",
      "chart-height-low",
    ]);
    expect(storage.getItem("chart-height-high")).toBe("false");
    expect(storage.getItem("chart-height-medium")).toBe("false");
    expect(storage.getItem("chart-height-low")).toBe("true");
  });

  it("rejects a fallback that is not an option", () => {
    const setting = defineSetting("a", BOOLEAN_CODEC, false);
    expect(() => defineRadioGroup([{ value: "a", setting }], "b")).toThrow();
  });
});
