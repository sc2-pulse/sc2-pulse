import { beforeEach, describe, expect, it } from "vitest";
import { THEME } from "../domain/enums";
import { applyDocumentTheme } from "./theme";

describe("applyDocumentTheme", () => {
  beforeEach(() => {
    document.head.innerHTML =
      '<link id="bootstrap-theme-light" rel="stylesheet" href="/light.css">' +
      '<link id="bootstrap-theme-override" rel="stylesheet" href="/sc2.css">';
    document.body.className = "theme-light";
  });

  it("switches the body class and the stylesheet before the override", () => {
    applyDocumentTheme(THEME.DARK, "/sc2");

    expect(document.body).toHaveClass("theme-dark");
    expect(document.body).not.toHaveClass("theme-light");
    const dark = document.getElementById("bootstrap-theme-dark");
    expect(dark).toHaveAttribute("href", "/sc2/static/bootstrap-dark.min.css");
    expect(dark?.nextElementSibling?.id).toBe("bootstrap-theme-override");
  });

  it("keeps the shown theme's stylesheet", () => {
    applyDocumentTheme(THEME.LIGHT, "");

    expect(document.body).toHaveClass("theme-light");
    expect(
      [...document.head.querySelectorAll("link")].map((link) => link.id),
    ).toEqual(["bootstrap-theme-light", "bootstrap-theme-override"]);
  });
});
