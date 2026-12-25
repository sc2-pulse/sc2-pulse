import { act, render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { SOCIAL_MEDIA } from "../../../core/domain/enums";
import { SettingsStore } from "../../../core/settings/settingsStore";
import { MemoryStorage } from "../../../core/settings/storage";
import { RuntimeConfigProvider } from "../../../ui/runtimeConfig";
import { SettingsProvider } from "../../../ui/settings";
import { SettingsTab } from "./SettingsTab";
import { testRuntimeConfig } from "../../../core/config/testing/runtimeConfig";

const CONFIG = testRuntimeConfig({
  streamServices: [SOCIAL_MEDIA.TWITCH, SOCIAL_MEDIA.UNKNOWN],
});

let storage: MemoryStorage;
let settings: SettingsStore;
let written: (string | undefined)[];

beforeEach(() => {
  storage = new MemoryStorage();
  written = [];
  settings = new SettingsStore(storage);
  settings.subscribe((key) => written.push(key));
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <RuntimeConfigProvider config={CONFIG}>
      <SettingsProvider store={settings}>{children}</SettingsProvider>
    </RuntimeConfigProvider>
  );
}

function renderTab() {
  const user = userEvent.setup();
  render(<SettingsTab />, { wrapper });
  return user;
}

function featuredStreams() {
  const element = document.getElementById("stream-filters-featured");
  if (element === null) throw new Error("featured stream filters not found");
  return within(element);
}

describe("SettingsTab", () => {
  it("shows legacy defaults", () => {
    renderTab();

    expect(screen.getByLabelText("Device")).toBeChecked();
    expect(screen.getByLabelText("Medium")).toBeChecked();
    expect(screen.getByLabelText("Position")).toHaveValue("dataXCursorY");
    expect(screen.getByLabelText("X align")).toHaveValue("left");
    expect(screen.getByLabelText("Y align")).toHaveValue("bottom");
    expect(screen.getByLabelText("MMR tooltip layout")).toHaveValue("vertical");
    expect(screen.getByLabelText("Begin at zero")).toBeChecked();
    expect(screen.getByLabelText("Games played")).toHaveValue("match");
    expect(
      screen.getByLabelText("Include previous season stats"),
    ).toBeChecked();
    expect(
      screen.getByLabelText("Gray out previous season stats"),
    ).toBeChecked();
    expect(screen.getByLabelText(/Main race games threshold/)).toHaveValue(75);
    expect(screen.getByLabelText("Visible")).not.toBeChecked();
    expect(
      screen.getByLabelText("Click on backdrop to close"),
    ).not.toBeChecked();
  });

  it("shows stored legacy values", () => {
    storage.setItem("theme-device", "false");
    storage.setItem("theme-dark", "true");
    storage.setItem("chart-height-low", "true");
    storage.setItem("chart-tooltip-position", "average");
    storage.setItem("chart-begin-at-zero", "false");
    storage.setItem("settings-games-played-number", "participant");
    storage.setItem("multi-race-main-race-threshold", "0");
    storage.setItem("cheaters-visible", "true");

    renderTab();

    expect(screen.getByLabelText("Dark")).toBeChecked();
    expect(screen.getByLabelText("Low")).toBeChecked();
    expect(screen.getByLabelText("Position")).toHaveValue("average");
    expect(screen.getByLabelText("Begin at zero")).not.toBeChecked();
    expect(screen.getByLabelText("Games played")).toHaveValue("participant");
    expect(screen.getByLabelText(/Main race games threshold/)).toHaveValue(0);
    expect(screen.getByLabelText("Visible")).toBeChecked();
  });

  it("writes every theme radio, like legacy radios", async () => {
    const user = renderTab();

    await user.click(screen.getByLabelText("Light"));

    expect(written).toEqual(["theme-device", "theme-light", "theme-dark"]);
    expect(storage.getItem("theme-device")).toBe("false");
    expect(storage.getItem("theme-light")).toBe("true");
    expect(storage.getItem("theme-dark")).toBe("false");
    expect(screen.getByLabelText("Light")).toBeChecked();
  });

  it("writes legacy formats", async () => {
    const user = renderTab();

    await user.selectOptions(
      screen.getByLabelText("Position"),
      "cursorXCursorY",
    );
    await user.selectOptions(screen.getByLabelText("Y align"), "auto");
    await user.click(screen.getByLabelText("Begin at zero"));
    const threshold = screen.getByLabelText(/Main race games threshold/);
    await user.clear(threshold);
    await user.type(threshold, "50");

    expect(storage.getItem("chart-tooltip-y-align")).toBe("auto");
    expect(storage.getItem("chart-begin-at-zero")).toBe("false");
    expect(storage.getItem("multi-race-main-race-threshold")).toBe("50");
  });

  it("enables the tooltip aligns only for the cursor position", async () => {
    const user = renderTab();
    const position = screen.getByLabelText("Position");
    const aligns = [
      screen.getByLabelText("X align"),
      screen.getByLabelText("Y align"),
    ];

    for (const align of aligns) expect(align).toBeDisabled();
    await user.selectOptions(position, "cursorXCursorY");
    for (const align of aligns) expect(align).toBeEnabled();
    await user.selectOptions(position, "average");
    for (const align of aligns) expect(align).toBeDisabled();
  });

  it("follows changes made outside of it", () => {
    renderTab();

    act(() => {
      storage.setItem("cheaters-visible", "true");
      settings.notifyExternalChange("cheaters-visible");
    });

    expect(screen.getByLabelText("Visible")).toBeChecked();
  });

  it("has the featured stream filters with their own keys and defaults", async () => {
    const user = renderTab();
    const filters = featuredStreams();

    expect(filters.getByLabelText("TWITCH")).toBeChecked();
    expect(filters.getByLabelText("UNKNOWN")).toBeChecked();
    expect(filters.queryByLabelText("YOUTUBE")).toBeNull();
    expect(filters.getByLabelText("ZERG")).toBeChecked();
    expect(filters.getByLabelText("Identified only")).toBeChecked();
    expect(filters.getByLabelText("Preferred languages")).toBeChecked();
    expect(filters.getByLabelText("Lax")).not.toBeChecked();
    expect(filters.getByLabelText("Mode")).toHaveValue("all");
    expect(filters.getByLabelText("Sort by")).toHaveValue("-topPercentRegion");
    expect(filters.getByLabelText("Limit")).toHaveValue(5);

    await user.click(filters.getByLabelText("UNKNOWN"));
    await user.click(filters.getByLabelText("ZERG"));
    await user.type(filters.getByLabelText("MMR min"), "4000");
    await user.selectOptions(filters.getByLabelText("Sort by"), "-viewers");

    expect(storage.getItem("stream-service-UNKNOWN-featured")).toBe("false");
    expect(storage.getItem("stream-race-ZERG-featured")).toBe("false");
    expect(storage.getItem("stream-rating-min-featured")).toBe("4000");
    expect(storage.getItem("stream-sort-by-featured")).toBe("-viewers");
  });
});
