import { describe, expect, it } from "vitest";
import { getHrefUrlSearchParams, urlencodeFormData } from "./urls";

describe("urls", () => {
  it.each([
    ["/sc2/?type=ladder&season=55#ladder", "type=ladder&season=55"],
    ["?a=1&a=2", "a=1&a=2"],
    ["/path", ""],
    ["#top", ""],
    // a "?" in the hash isn't a query
    ["/no-params#hash?not=params", "%23hash="],
  ])("getHrefUrlSearchParams(%j)", (href, expected) => {
    expect(getHrefUrlSearchParams(href).toString()).toBe(expected);
  });

  it("encodes the string fields of a form", () => {
    const formData = new FormData();
    formData.append("name", "a b&c");
    formData.append("name", "ü");
    formData.append("file", new Blob(["x"]), "x.txt");
    formData.append("empty", "");
    expect(urlencodeFormData(formData)).toBe("name=a+b%26c&name=%C3%BC&empty=");
  });
});
