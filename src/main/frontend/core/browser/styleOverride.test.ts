import { describe, expect, it } from "vitest";
import { setStyleOverride } from "./styleOverride";

function rules(): string[] {
  const style = document.getElementById("personal-style-override");
  if (!(style instanceof HTMLStyleElement) || style.sheet === null) return [];
  return [...style.sheet.cssRules].map((rule) => rule.cssText);
}

describe("setStyleOverride", () => {
  it("keeps one rule per selector and removes it with null", () => {
    setStyleOverride(".a", "display: none;");
    setStyleOverride(".b", "color: red;");
    setStyleOverride(".a", "display: block;");

    expect(rules()).toHaveLength(2);
    expect(rules()[0]).toContain("display: block");

    setStyleOverride(".a", null);

    expect(rules()).toHaveLength(1);
    expect(rules()[0]).toContain("color: red");
  });
});
