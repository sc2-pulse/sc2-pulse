import { describe, expect, it } from "vitest";
import { THEME } from "../domain/enums";
import { SettingsStore } from "../settings/settingsStore";
import { MemoryStorage } from "../settings/storage";
import {
  parseThemeCookie,
  readThemePreference,
  resolveTheme,
  themeCookie,
} from "./theme";
import type { ThemePreference } from "./theme";

describe("theme", () => {
  it.each<[Record<string, string>, ThemePreference]>([
    [{}, "device"],
    [{ "theme-device": "true" }, "device"],
    [{ "theme-light": "true", "theme-dark": "false" }, THEME.LIGHT],
    [{ "theme-light": "false", "theme-dark": "true" }, THEME.DARK],
    // Legacy checks light first.
    [{ "theme-light": "true", "theme-dark": "true" }, THEME.LIGHT],
  ])("preference of %j is %j", (items, expected) => {
    const settings = new SettingsStore(new MemoryStorage(items));
    expect(readThemePreference(settings)).toBe(expected);
  });

  it.each<[ThemePreference, boolean, typeof THEME.LIGHT | typeof THEME.DARK]>([
    ["device", false, THEME.LIGHT],
    ["device", true, THEME.DARK],
    [THEME.LIGHT, true, THEME.LIGHT],
    [THEME.DARK, false, THEME.DARK],
  ])("%j with prefers-dark %s is %j", (preference, prefersDark, expected) => {
    expect(resolveTheme(preference, prefersDark)).toBe(expected);
  });

  it("writes the legacy cookie", () => {
    expect(themeCookie(THEME.DARK, "/sc2")).toBe(
      "theme=dark;path=/sc2/;max-age=315360000;secure;SameSite=Lax",
    );
    expect(themeCookie(THEME.LIGHT, "")).toBe(
      "theme=light;path=/;max-age=315360000;secure;SameSite=Lax",
    );
  });

  it.each([
    [undefined, THEME.LIGHT],
    ["dark", THEME.DARK],
    ["DARK", THEME.DARK],
    ["light", THEME.LIGHT],
    ["unknown", THEME.LIGHT],
  ])("cookie %j is %j", (value, expected) => {
    expect(parseThemeCookie(value)).toBe(expected);
  });
});
