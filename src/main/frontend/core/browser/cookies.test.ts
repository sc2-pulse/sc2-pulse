import { describe, expect, it } from "vitest";
import { getCookie } from "./cookies";

describe("getCookie", () => {
  it.each([
    ["XSRF-TOKEN", "a=1; XSRF-TOKEN=abc-123; b=2", "abc-123"],
    ["XSRF-TOKEN", "XSRF-TOKEN=first", "first"],
    ["b", "a=1;b=2", "2"],
    ["b", "a=1;   b=x%20y", "x y"],
    ["a", "ab=1; a=2", "2"],
    ["b", "a=100%; b=x%20y", "x y"],
    ["a", "a=100%; b=2", "100%"],
    ["a", "a=x%3By; b=2", "x;y"],
    ["missing", "a=1", undefined],
    ["a", "", undefined],
  ])("getCookie(%j) of %j", (name, cookies, expected) => {
    expect(getCookie(name, cookies)).toBe(expected);
  });
});
