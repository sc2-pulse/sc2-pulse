import { describe, expect, it } from "vitest";
import type { LadderDistinctCharacter } from "../../core/queries/characters";
import {
  normalizeSearchName,
  orderSearchCharacters,
  parseCharacterSearchParams,
  shownSearchStats,
} from "./model";

function character(
  id: number,
  currentRating: number | null,
  ratingMax: number | null,
): LadderDistinctCharacter {
  return {
    ratingMax,
    currentStats: { rating: currentRating, gamesPlayed: 1 },
    previousStats: { rating: 1000, gamesPlayed: 2 },
    members: {
      character: {
        id,
        accountId: id,
        battlenetId: id,
        realm: 1,
        region: "EU",
        name: "name#1",
      },
      account: { partition: "GLOBAL", battleTag: "tag#1" },
    },
  };
}

describe("normalizeSearchName", () => {
  it.each([
    [" Serral ", "Serral"],
    ["[clan", "[clan]"],
    [" [clan] ", "[clan]"],
    ["", ""],
  ])("normalizes %j to %j", (name, expected) => {
    expect(normalizeSearchName(name)).toBe(expected);
  });
});

describe("orderSearchCharacters", () => {
  const characters = [
    character(1, null, 5000),
    character(2, 3000, 3000),
    character(3, 3000, 4000),
  ];

  it("keeps the server order when previous stats are included", () => {
    expect(orderSearchCharacters(characters, true)).toBe(characters);
  });

  it("orders by current rating, then best rating, without previous stats", () => {
    expect(
      orderSearchCharacters(characters, false).map(
        (entry) => entry.members.character.id,
      ),
    ).toEqual([3, 2, 1]);
  });
});

describe("shownSearchStats", () => {
  it.each([
    [3000, true, 3000, true],
    [3000, false, 3000, true],
    [null, true, 1000, false],
    [0, true, 1000, false],
    [null, false, null, false],
  ])(
    "rating %j, include previous %j: shows %j, current %j",
    (rating, includePrevious, shownRating, current) => {
      const shown = shownSearchStats(
        character(1, rating, null),
        includePrevious,
      );
      expect(shown.stats.rating).toBe(shownRating);
      expect(shown.current).toBe(current);
    },
  );
});

describe("parseCharacterSearchParams", () => {
  it("parses the searched name", () => {
    expect(
      parseCharacterSearchParams(
        new URLSearchParams("type=search&name=Serral"),
      ),
    ).toBe("Serral");
  });

  it.each([
    ["type=search", "Invalid parameters: name (missing)"],
    ["type=search&name=", "Invalid parameters: name="],
  ])("rejects %s", (search, message) => {
    expect(() =>
      parseCharacterSearchParams(new URLSearchParams(search)),
    ).toThrow(expect.objectContaining({ message }));
  });
});
