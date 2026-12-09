import { describe, expect, it } from "vitest";
import { getCookie } from "../../core/browser/cookies";
import { loadLegacyScripts } from "./loadLegacyScripts";

describe("getCookie", () => {
  it.each([
    ["XSRF-TOKEN", "a=1; XSRF-TOKEN=abc-123; b=2"],
    ["XSRF-TOKEN", "XSRF-TOKEN=first"],
    ["b", "a=1;b=2"],
    ["b", "a=1;   b=x%20y"],
    ["a", "ab=1; a=2"],
    ["missing", "a=1"],
    ["a", ""],
  ])("getCookie(%j) of %j", (name, cookies) => {
    const legacy = loadLegacyScripts(["Util.js"], ["Util"], {
      document: { cookie: cookies },
    }) as { Util: { getCookie(name: string): string } };

    expect(getCookie(name, cookies) ?? "").toBe(legacy.Util.getCookie(name));
  });
});
