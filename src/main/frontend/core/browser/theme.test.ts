import { beforeEach, describe, expect, it } from "vitest";
import { THEME } from "../domain/enums";
import { applyDocumentTheme } from "./theme";

const LIGHT = "bootstrap-theme-light";
const DARK = "bootstrap-theme-dark";
const OVERRIDE = "bootstrap-theme-override";

/** The stylesheets in document order: id and media. */
function stylesheets(): [string, string | null][] {
  return [...document.head.querySelectorAll("link")].map((link) => [
    link.id,
    link.getAttribute("media"),
  ]);
}

function finishLoading(id: string): void {
  document.getElementById(id)?.dispatchEvent(new Event("load"));
}

describe("applyDocumentTheme", () => {
  beforeEach(() => {
    document.head.innerHTML =
      `<link id="${LIGHT}" rel="stylesheet" href="/light.css">` +
      `<link id="${OVERRIDE}" rel="stylesheet" href="/sc2.css">`;
    document.body.className = "theme-light";
  });

  it("replaces the stylesheet once the new one has loaded", () => {
    applyDocumentTheme(THEME.DARK, "/sc2");

    expect(document.body.className).toBe("theme-dark");
    expect(stylesheets()).toEqual([
      [LIGHT, null],
      [DARK, null],
      [OVERRIDE, null],
    ]);

    finishLoading(DARK);

    expect(stylesheets()).toEqual([
      [DARK, null],
      [OVERRIDE, null],
    ]);
  });

  it("shows a stylesheet per color scheme for the device theme", () => {
    applyDocumentTheme("device", "");

    expect(document.body.className).toBe("theme-device");
    // Unlimited until the dark one has loaded.
    expect(stylesheets()[0]).toEqual([LIGHT, null]);

    finishLoading(DARK);

    expect(stylesheets()).toEqual([
      [LIGHT, "(prefers-color-scheme: light)"],
      [DARK, "(prefers-color-scheme: dark)"],
      [OVERRIDE, null],
    ]);
  });

  it("changes from the device theme without waiting", () => {
    applyDocumentTheme("device", "");
    finishLoading(DARK);

    applyDocumentTheme(THEME.DARK, "");

    expect(document.body.className).toBe("theme-dark");
    expect(stylesheets()).toEqual([
      [DARK, null],
      [OVERRIDE, null],
    ]);
  });

  it("ends an unfinished change", () => {
    applyDocumentTheme(THEME.DARK, "");
    applyDocumentTheme(THEME.LIGHT, "");
    finishLoading(DARK);

    expect(document.body.className).toBe("theme-light");
    expect(stylesheets()).toEqual([
      [LIGHT, null],
      [OVERRIDE, null],
    ]);
  });
});
