import { describe, expect, it } from "vitest";
import {
  convertFakeName,
  isFakeBattleTag,
  isUndefinedRank,
  needToUnmaskName,
  unmaskName,
} from "./player";
import type { UnmaskableMember, UnmaskedName } from "./player";

const BARCODE = "lIlIlI";

describe("player names", () => {
  it.each([
    ["Serral", null, "Serral#456", false],
    [BARCODE, null, "Real#456", true],
    // "f" is the server's fake BattleTag name
    [BARCODE, null, "f#456", false],
    [BARCODE, "Pro", "f#456", true],
    ["Name", undefined, "Tag#1", false],
  ])(
    "needToUnmaskName(%j, %j, %j)",
    (name, proNickname, battleTag, expected) => {
      expect(needToUnmaskName(name, proNickname, battleTag)).toBe(expected);
    },
  );

  it.each<[string, UnmaskableMember, UnmaskedName]>([
    [
      "a regular name",
      { character: { name: "Serral#123" }, account: { battleTag: "S#1" } },
      {
        maskedName: "Serral",
        maskedTeam: null,
        unmaskedName: "Serral",
        unmaskedTeam: null,
      },
    ],
    [
      "a barcode by the BattleTag",
      {
        character: { name: "lIlIlI#123" },
        account: { battleTag: "Real#456" },
        clan: { tag: "CLAN" },
      },
      {
        maskedName: BARCODE,
        maskedTeam: "CLAN",
        unmaskedName: "Real",
        unmaskedTeam: "CLAN",
      },
    ],
    [
      "a barcode with a fake BattleTag",
      {
        character: { name: "lIlIlI#123" },
        account: { battleTag: "f#456" },
        clan: null,
      },
      {
        maskedName: BARCODE,
        maskedTeam: null,
        unmaskedName: BARCODE,
        unmaskedTeam: null,
      },
    ],
    [
      "a pro player with a team",
      {
        character: { name: "lIlIlI#123" },
        account: { battleTag: "Real#456" },
        clan: { tag: "CLAN" },
        proNickname: "Pro",
        proTeam: "Team",
      },
      {
        maskedName: BARCODE,
        maskedTeam: "CLAN",
        unmaskedName: "Pro",
        unmaskedTeam: "Team",
      },
    ],
    [
      "a pro player without a team",
      {
        character: { name: "Name#1" },
        account: { battleTag: "Tag#1" },
        clan: { tag: "CLAN" },
        proNickname: "Pro",
        proTeam: null,
      },
      {
        maskedName: "Name",
        maskedTeam: "CLAN",
        unmaskedName: "Pro",
        unmaskedTeam: "CLAN",
      },
    ],
    [
      "a name without a discriminator (empty)",
      { character: { name: "NoHash" }, account: { battleTag: "Tag#1" } },
      {
        maskedName: "",
        maskedTeam: null,
        unmaskedName: "",
        unmaskedTeam: null,
      },
    ],
  ])("unmasks %s", (_, member, expected) => {
    expect(unmaskName(member)).toEqual(expected);
  });

  it.each([
    ["f#1", true],
    ["F#1", false],
    ["f", false],
    ["fake#1", false],
    ["a#1", false],
  ])("isFakeBattleTag(%j)", (battleTag, expected) => {
    expect(isFakeBattleTag(battleTag)).toBe(expected);
  });

  it.each([
    ["f", 42],
    ["name", "name"],
    ["", ""],
  ])("convertFakeName(%j)", (name, expected) => {
    expect(convertFakeName({ character: { id: 42 } }, name)).toBe(expected);
  });

  it.each([
    [0, true],
    [1, false],
    [100, false],
    [null, true],
    [undefined, true],
  ])("isUndefinedRank(%j)", (rank, expected) => {
    expect(isUndefinedRank(rank)).toBe(expected);
  });
});
