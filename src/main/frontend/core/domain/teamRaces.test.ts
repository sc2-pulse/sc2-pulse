import { describe, expect, it } from "vitest";
import { RACE } from "./enums";
import {
  memberRaces,
  parseMainRaceThreshold,
  raceSharesTitle,
} from "./teamRaces";

describe("memberRaces", () => {
  it("has no races without played games", () => {
    expect(memberRaces(null, 75)).toBeNull();
    expect(memberRaces({}, 75)).toBeNull();
    expect(memberRaces({ TERRAN: 0 }, 75)).toBeNull();
  });

  it("shows only the favorite race above the threshold", () => {
    expect(memberRaces({ ZERG: 8, TERRAN: 2 }, 75)).toEqual({
      favorite: RACE.ZERG,
      shares: null,
    });
  });

  it("shows every played race at or below the threshold, in input order", () => {
    expect(memberRaces({ PROTOSS: 3, TERRAN: 1, ZERG: 0 }, 75)).toEqual({
      favorite: RACE.PROTOSS,
      shares: [
        { race: RACE.PROTOSS, games: 3, percentage: 75 },
        { race: RACE.TERRAN, games: 1, percentage: 25 },
      ],
    });
  });
});

describe("raceSharesTitle", () => {
  it("lists the races like legacy segmented bars", () => {
    const races = memberRaces({ RANDOM: 2, ZERG: 1 }, 75);
    expect(raceSharesTitle(races?.shares ?? [], "Games")).toBe(
      "Games: random: 2 (66.7%), zerg: 1 (33.3%)",
    );
  });
});

describe("parseMainRaceThreshold", () => {
  it.each([
    ["60", 60],
    ["60.5", 60],
    ["", 75],
    ["0", 75],
    ["abc", 75],
  ])("%j", (text, threshold) => {
    expect(parseMainRaceThreshold(text)).toBe(threshold);
  });
});
