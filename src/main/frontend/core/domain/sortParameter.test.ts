import { describe, expect, it } from "vitest";
import { SORTING_ORDER } from "./enums";
import { SortParameter } from "./sortParameter";

describe("SortParameter", () => {
  it.each<[string, string, keyof typeof SORTING_ORDER, string]>([
    ["rating", "rating", "ASC", "rating"],
    ["-rating", "rating", "DESC", "-rating"],
    ["+rating", "rating", "ASC", "rating"],
    ["-", "", "DESC", "-"],
    ["+", "", "ASC", ""],
    ["", "", "ASC", ""],
    ["--rating", "-rating", "DESC", "--rating"],
  ])("fromPrefixedString(%j)", (str, field, order, prefixed) => {
    const sort = SortParameter.fromPrefixedString(str);
    expect(sort.field).toBe(field);
    expect(sort.order).toBe(SORTING_ORDER[order]);
    expect(sort.toPrefixedString()).toBe(prefixed);
  });
});
