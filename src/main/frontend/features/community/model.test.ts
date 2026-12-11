import { describe, expect, it } from "vitest";
import { RACE, SOCIAL_MEDIA } from "../../core/domain/enums";
import type { LadderVideoStream, StreamTeam } from "../../core/queries/streams";
import {
  filterSecondaryPlayerStreams,
  isCurrentStreamTeam,
  ratingRangeError,
  streamerName,
  streamParameters,
  teamHistoryHref,
  type StreamFilterValues,
} from "./model";

const SEARCH_DEFAULTS: StreamFilterValues = {
  services: [SOCIAL_MEDIA.TWITCH, SOCIAL_MEDIA.BILIBILI],
  races: Object.values(RACE),
  identifiedOnly: false,
  languages: null,
  lax: true,
  ratingMin: "",
  ratingMax: "",
  teamFormat: "all",
  sort: "-rating",
  limitPlayer: null,
};

function proStream(proPlayerId: number, streamId: string): LadderVideoStream {
  return {
    stream: { id: streamId },
    proPlayer: { proPlayer: { id: proPlayerId, nickname: "Pro" } },
  };
}

const TEAM: StreamTeam = {
  divisionId: 1,
  league: { queueType: 201, teamType: 0, type: 6 },
  queueType: 201,
  teamType: 0,
  region: "EU",
  season: 1,
  legacyId: "2.10.1",
  rating: 5000,
  wins: 1,
  losses: 0,
  ties: 0,
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  lastPlayed: "2020-01-01T00:00:00Z",
};

describe("streamParameters", () => {
  it("sends the legacy stream search parameters", () => {
    expect(streamParameters(SEARCH_DEFAULTS)).toEqual({
      service: ["TWITCH", "BILIBILI"],
      sort: "-rating",
      identifiedOnly: false,
      race: ["TERRAN", "PROTOSS", "ZERG", "RANDOM"],
      teamFormat: ["_1V1", "_2V2", "_3V3", "_4V4", "ARCHON"],
      lax: true,
    });
  });

  it("sends languages, MMR range, modes and the player limit when set", () => {
    expect(
      streamParameters({
        ...SEARCH_DEFAULTS,
        services: [SOCIAL_MEDIA.TWITCH],
        races: [RACE.ZERG],
        languages: ["en-US", "de"],
        ratingMin: "3000",
        ratingMax: "4500",
        teamFormat: "Team",
        limitPlayer: "3",
      }),
    ).toMatchObject({
      service: ["TWITCH"],
      race: ["ZERG"],
      language: ["en-US", "de"],
      ratingMin: 3000,
      ratingMax: 4500,
      teamFormat: ["_2V2", "_3V3", "_4V4", "ARCHON"],
      limitPlayer: 3,
    });
    expect(
      streamParameters({ ...SEARCH_DEFAULTS, teamFormat: "1V1" }).teamFormat,
    ).toEqual(["_1V1"]);
  });

  it("limits featured players to the skilled slot count by default", () => {
    expect(
      streamParameters({ ...SEARCH_DEFAULTS, limitPlayer: "" }).limitPlayer,
    ).toBe(5);
  });
});

describe("ratingRangeError", () => {
  it.each([
    ["", "", null],
    ["3000", "", null],
    ["", "3000", null],
    ["3000", "3000", null],
    ["900", "1000", null],
    ["3000", "2999", "MMR max must be greater than or equal to MMR min"],
  ])("min %j, max %j", (min, max, error) => {
    expect(ratingRangeError(min, max)).toBe(error);
  });
});

describe("filterSecondaryPlayerStreams", () => {
  it("keeps the first stream of every pro player and anonymous streams", () => {
    const anonymous: LadderVideoStream = { stream: { id: "a" } };
    const first = proStream(1, "1");
    const other = proStream(2, "2");
    expect(
      filterSecondaryPlayerStreams([
        first,
        anonymous,
        proStream(1, "3"),
        other,
      ]),
    ).toEqual([first, anonymous, other]);
  });
});

describe("streamerName", () => {
  it("names pro players with their team, others by their user name", () => {
    expect(
      streamerName({
        stream: { userName: "user" },
        proPlayer: {
          proPlayer: { nickname: "Serral" },
          proTeam: { shortName: "BC" },
        },
      }),
    ).toBe("[BC]Serral");
    expect(streamerName(proStream(1, "1"))).toBe("Pro");
    expect(streamerName({ stream: { userName: "user" } })).toBe("user");
  });
});

describe("isCurrentStreamTeam", () => {
  const lastPlayed = Date.parse("2020-01-01T00:00:00Z");

  it("is current for 40 minutes after the last game", () => {
    expect(isCurrentStreamTeam(TEAM, lastPlayed + 40 * 60_000)).toBe(true);
    expect(isCurrentStreamTeam(TEAM, lastPlayed + 40 * 60_000 + 1)).toBe(false);
    expect(isCurrentStreamTeam({ ...TEAM, lastPlayed: null }, lastPlayed)).toBe(
      false,
    );
  });
});

describe("teamHistoryHref", () => {
  it("links the team MMR history page of the team", () => {
    expect(teamHistoryHref("/sc2", TEAM)).toBe(
      "/sc2/team/history?type=team-mmr&teamLegacyUid=201-0-2-2.10.1",
    );
  });
});
