import { describe, expect, it } from "vitest";
import {
  emptySelection,
  matchingOptions,
  moveSelection,
  pickSelection,
  searchSelection,
} from "./selection";

const OPTIONS = [
  { value: 1, label: "Kestrel, Mira Kestrel" },
  { value: 2, label: "NovaStrike, Jonas Lind" },
  { value: 3, label: "Nova" },
];

describe("filtered selection", () => {
  it("matches labels case-insensitively, nothing for an empty search", () => {
    expect(matchingOptions(OPTIONS, "NOVA").map((o) => o.value)).toEqual([
      2, 3,
    ]);
    expect(matchingOptions(OPTIONS, "")).toEqual([]);
    expect(matchingOptions(OPTIONS, " nova ")).toEqual([]);
    expect(matchingOptions(OPTIONS, " nova ", true)).toHaveLength(2);
  });

  it("checks the first match, keeps a checked one that still matches", () => {
    const first = searchSelection(emptySelection<number>(), OPTIONS, "nova");
    expect(first).toEqual({ search: "nova", selected: 2, shown: true });
    const moved = moveSelection(first, OPTIONS, true);
    expect(moved.selected).toBe(3);
    expect(searchSelection(moved, OPTIONS, "nov").selected).toBe(3);
    expect(searchSelection(moved, OPTIONS, "x")).toEqual({
      search: "x",
      selected: null,
      shown: false,
    });
  });

  it("stops moving at the first and last match", () => {
    const first = searchSelection(emptySelection<number>(), OPTIONS, "nova");
    expect(moveSelection(first, OPTIONS, false).selected).toBe(2);
    const last = moveSelection(first, OPTIONS, true);
    expect(moveSelection(last, OPTIONS, true).selected).toBe(3);
  });

  it("picks by value: the label is the search, the only match hides", () => {
    expect(pickSelection(OPTIONS, 1)).toEqual({
      search: "Kestrel, Mira Kestrel",
      selected: 1,
      shown: false,
    });
    // "Nova" is part of "NovaStrike, …": both stay shown
    expect(pickSelection(OPTIONS, 3)).toEqual({
      search: "Nova",
      selected: 3,
      shown: true,
    });
    expect(pickSelection(OPTIONS, null)).toEqual(emptySelection());
  });
});
