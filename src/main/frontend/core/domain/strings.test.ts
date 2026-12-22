import { describe, expect, it } from "vitest";
import {
  addStringTail,
  camelCaseToKebabCase,
  countryCodeToEmoji,
  encodeSpace,
  kebabCaseToCamelCase,
  snakeCaseToCamelCase,
  translateUnderscore,
} from "./strings";

describe("strings", () => {
  it.each([
    [
      "",
      {
        kebabToCamel: "",
        camelToKebab: "",
        snakeToCamel: "",
        underscoreToSpace: "",
      },
    ],
    [
      "abc",
      {
        kebabToCamel: "abc",
        camelToKebab: "abc",
        snakeToCamel: "abc",
        underscoreToSpace: "abc",
      },
    ],
    [
      "some-kebab-case",
      {
        kebabToCamel: "someKebabCase",
        camelToKebab: "some-kebab-case",
        snakeToCamel: "someKebabCase",
        underscoreToSpace: "some-kebab-case",
      },
    ],
    [
      "SOME_SNAKE_CASE",
      {
        kebabToCamel: "some_snake_case",
        camelToKebab: "some_-snake_-case",
        snakeToCamel: "someSnakeCase",
        underscoreToSpace: "SOME SNAKE CASE",
      },
    ],
    [
      "camelCaseString",
      {
        kebabToCamel: "camelcasestring",
        camelToKebab: "camel-case-string",
        snakeToCamel: "camelcasestring",
        underscoreToSpace: "camelCaseString",
      },
    ],
    [
      "HTMLParser",
      {
        kebabToCamel: "htmlparser",
        camelToKebab: "html-parser",
        snakeToCamel: "htmlparser",
        underscoreToSpace: "HTMLParser",
      },
    ],
    [
      "getHTTPResponseCode",
      {
        kebabToCamel: "gethttpresponsecode",
        camelToKebab: "get-http-response-code",
        snakeToCamel: "gethttpresponsecode",
        underscoreToSpace: "getHTTPResponseCode",
      },
    ],
    [
      "  _under_score_  ",
      {
        kebabToCamel: "  _under_score_  ",
        camelToKebab: "  _under_score_  ",
        snakeToCamel: "  UnderScore_  ",
        underscoreToSpace: "under score",
      },
    ],
    [
      "MiXeD-case_value",
      {
        kebabToCamel: "mixedCase_value",
        camelToKebab: "mi-xe-d-case_value",
        snakeToCamel: "mixedCaseValue",
        underscoreToSpace: "MiXeD-case value",
      },
    ],
  ])("converts the case of %j", (str, expected) => {
    expect({
      kebabToCamel: kebabCaseToCamelCase(str),
      camelToKebab: camelCaseToKebabCase(str),
      snakeToCamel: snakeCaseToCamelCase(str),
      underscoreToSpace: translateUnderscore(str),
    }).toEqual(expected);
  });

  it.each([
    ["a b&c=d", "a+b%26c%3Dd"],
    ["ü ö", "%C3%BC+%C3%B6"],
    ["+%", "%2B%25"],
  ])("encodeSpace(%j)", (str, expected) => {
    expect(encodeSpace(str)).toBe(expected);
  });

  it.each([
    ["ab", ["abcd", "a"], ".", "ab.."],
    ["", ["xyz"], " ", "   "],
    ["abc", ["abc"], "-", "abc"],
    // longer than the others: kept as is
    ["abcd", ["ab"], "-", "abcd"],
  ] as [string, string[], string, string][])(
    "addStringTail(%j, %j, %j)",
    (str, strs, tail, expected) => {
      expect(addStringTail(str, strs, tail)).toBe(expected);
    },
  );

  it.each([
    ["UA", "🇺🇦"],
    ["us", "🈚🈘"],
    ["KR", "🇰🇷"],
  ])("countryCodeToEmoji(%j)", (iso, expected) => {
    expect(countryCodeToEmoji(iso)).toBe(expected);
  });
});
