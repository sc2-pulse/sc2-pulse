import { describe, expect, it } from "vitest";
import { CHEATER_FLAG, RACE, TEAM_FORMAT } from "../../core/domain/enums";
import type { LadderTeamMember } from "../../core/queries/characters";
import type { LadderPlayerCharacterReport } from "../../core/queries/reports";
import {
  characterDescription,
  characterMmrQueueData,
  characterPageTitle,
  characterTitle,
  legacyUidRace,
  parseCharacterParams,
  reportsCheaterFlag,
  withEvidenceVotes,
} from "./model";

function member(overrides: Partial<LadderTeamMember> = {}): LadderTeamMember {
  return {
    character: {
      id: 7,
      accountId: 3,
      battlenetId: 11,
      realm: 2,
      region: "EU",
      name: "Serral#123",
    },
    account: { id: 3, partition: "GLOBAL", battleTag: "Serral#456" },
    ...overrides,
  };
}

function report(
  status: boolean | null,
  restrictions: boolean,
): LadderPlayerCharacterReport {
  return {
    member: member(),
    report: {
      id: 1,
      playerCharacterId: 7,
      type: "CHEATER",
      status,
      restrictions,
      archived: false,
      statusChangeDateTime: "2020-01-01T00:00:00Z",
    },
    evidence: [],
  };
}

describe("parseCharacterParams", () => {
  it("parses the character id", () => {
    expect(
      parseCharacterParams(new URLSearchParams("type=character&id=7")),
    ).toBe(7);
  });

  it.each([
    ["type=character", "Invalid parameters: id (missing)"],
    ["id=x", "Invalid parameters: id=x"],
    ["id=0", "Invalid parameters: id=0"],
  ])("rejects %s", (search, message) => {
    expect(() => parseCharacterParams(new URLSearchParams(search))).toThrow(
      message,
    );
  });
});

describe("characterTitle", () => {
  it("shows the in-game name with its clan and the discriminator", () => {
    const title = characterTitle(
      member({ clan: { id: 5, tag: "AURA", region: "EU", name: "Aura" } }),
    );

    expect(title).toMatchObject({
      name: "Serral",
      clan: { id: 5, tag: "AURA" },
      team: null,
      additionalName: "#123",
      additionalClan: null,
      pro: false,
    });
    expect(characterPageTitle(title)).toBe("[AURA]Serral(#123)");
  });

  it("unmasks pro players: pro team, the in-game name and clan in parentheses", () => {
    const title = characterTitle(
      member({
        character: { ...member().character, name: "IIIIIIIIIIII#1" },
        clan: { id: 5, tag: "AURA", region: "EU", name: "Aura" },
        proNickname: "Serral",
        proTeam: "ENCE",
      }),
    );

    expect(title).toMatchObject({
      name: "Serral",
      clan: null,
      team: "ENCE",
      additionalName: "IIIIIIIIIIII#1",
      additionalClan: { id: 5, tag: "AURA" },
      pro: true,
    });
    expect(characterPageTitle(title)).toBe(
      "[ENCE]Serral([AURA]IIIIIIIIIIII#1)",
    );
  });
});

describe("characterDescription", () => {
  it.each([
    ["Serral#456", "Serral/Serral#456 career best MMR"],
    ["f#123", "Serral/ career best MMR"],
  ])("names the BattleTag %s unless it's fake", (battleTag, start) => {
    expect(
      characterDescription(
        member({ account: { id: 3, partition: "GLOBAL", battleTag } }),
      ),
    ).toMatch(new RegExp(`^${start}`));
  });
});

describe("reportsCheaterFlag", () => {
  it.each([
    [[], null],
    [[report(null, true), report(false, true)], CHEATER_FLAG.REPORTED],
    [[report(true, false), report(null, true)], CHEATER_FLAG.SUSPICIOUS],
    [[report(true, false), report(true, true)], CHEATER_FLAG.CHEATER],
  ])("flags %j as %j", (reports, flag) => {
    expect(reportsCheaterFlag(reports)).toBe(flag);
  });
});

describe("withEvidenceVotes", () => {
  it("replaces the votes of the voted evidence only", () => {
    const evidence = (id: number) => ({
      evidence: {
        id,
        playerCharacterReportId: 1,
        description: "",
        archived: false,
        created: "2020-01-01T00:00:00Z",
        statusChangeDateTime: "2020-01-01T00:00:00Z",
      },
      votes: [],
    });
    const vote = {
      vote: {
        evidenceId: 2,
        evidenceCreated: "2020-01-01T00:00:00Z",
        voterAccountId: 9,
        vote: true,
        updated: "2020-01-02T00:00:00Z",
      },
    };
    const reports = [
      { ...report(null, true), evidence: [evidence(1), evidence(2)] },
    ];

    const updated = withEvidenceVotes(reports, [vote]);

    expect(updated[0]?.evidence.map((e) => e.votes)).toEqual([[], [vote]]);
  });
});

describe("characterMmrQueueData", () => {
  it("has the 1v1 teams of every race, named by race", () => {
    const data = characterMmrQueueData(member(), TEAM_FORMAT._1V1);

    expect(data.legacyUids).toEqual([
      "201-0-2-2.11.1",
      "201-0-2-2.11.2",
      "201-0-2-2.11.3",
      "201-0-2-2.11.4",
    ]);
    expect([...data.teamNames.values()]).toEqual([
      "terran",
      "protoss",
      "zerg",
      "random",
    ]);
    expect(data.legacyUids.map(legacyUidRace)).toEqual(Object.values(RACE));
  });

  it("has the random team of other formats, without a race", () => {
    const data = characterMmrQueueData(member(), TEAM_FORMAT._2V2);

    expect(data.legacyUids).toEqual(["202-1-2-2.11."]);
    expect([...data.teamNames.values()]).toEqual(["all"]);
    expect(legacyUidRace("202-1-2-2.11.")).toBeNull();
  });
});
