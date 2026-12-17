import { describe, expect, it } from "vitest";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import type {
  LadderMatch,
  LadderMatchParticipant,
  LadderTeamState,
} from "../../core/queries/matches";
import type { LadderTeam } from "../../core/queries/teams";
import {
  checkTeamStates,
  matchLength,
  matchViews,
  MissingTeamStateError,
  teamAtMatch,
  type IsMainParticipant,
  type MatchRow,
  type VersusLinks,
} from "./model";

function team(id: number, legacyId: string): LadderTeam {
  return {
    id,
    rating: 3000,
    wins: 30,
    losses: 20,
    ties: 0,
    divisionId: 1,
    globalRank: 100,
    globalTeamCount: 1000,
    league: { type: 4, queueType: 201, teamType: 0 },
    tierType: 0,
    legacyId,
    queueType: 201,
    teamType: 0,
    primaryDataUpdated: "2020-01-01T00:00:00Z",
    region: "EU",
    season: 1,
    lastPlayed: "2020-01-02T00:00:00Z",
    members: [
      {
        character: {
          id,
          accountId: id,
          battlenetId: id,
          name: `player${String(id)}#1`,
          realm: 1,
          region: "EU",
        },
        account: { id, battleTag: `tag${String(id)}#1`, partition: "GLOBAL" },
        raceGames: { ZERG: 10 },
      },
    ],
  };
}

const TEAM_1 = team(1, "1.1.1");
const TEAM_2 = team(2, "1.2.1");
const TEAM_3 = team(3, "1.3.1");

function participant(
  characterId: number,
  decision: LadderMatchParticipant["participant"]["decision"],
  ladderTeam: LadderTeam | null,
  extra: Partial<LadderMatchParticipant> = {},
): LadderMatchParticipant {
  return {
    participant: {
      decision,
      matchId: 1,
      playerCharacterId: characterId,
      ratingChange: decision === "WIN" ? 15 : -15,
    },
    team: ladderTeam,
    ...extra,
  };
}

function match(
  date: string,
  participants: LadderMatchParticipant[],
  duration: number | null = 600,
): LadderMatch {
  return {
    map: { id: 1, name: "Amber Basin LE" },
    match: {
      date,
      discriminator: date,
      duration,
      mapId: 1,
      region: "EU",
      type: "_1V1",
      updated: date,
    },
    participants,
  };
}

const ALL_TYPES: VersusLinks = { kind: "main-team", matchTypeValue: "all" };

const MAIN_TEAM_1: IsMainParticipant = (ref) =>
  ref.kind === "member" && ref.team.team.id === 1;

function teamRow(row: MatchRow | undefined) {
  if (row?.kind !== "team") throw new Error("not a team row");
  return row;
}

describe("matchViews", () => {
  it("shows winners first, one row per team, unknown participants as their own rows", () => {
    const [view] = matchViews(
      [
        match("2020-01-02T00:00:00Z", [
          participant(2, "LOSS", TEAM_2),
          participant(3, "LOSS", null),
          participant(1, "WIN", TEAM_1, {
            twitchVodUrl: "https://www.twitch.tv/videos/1?t=10s",
            subOnlyTwitchVod: true,
          }),
          participant(1, "WIN", TEAM_1),
        ]),
      ],
      MAIN_TEAM_1,
      false,
      { kind: "main-team", matchTypeValue: "_1V1" },
    );

    expect(view?.rows.map((row) => row.kind)).toEqual([
      "team",
      "team",
      "unknown",
    ]);
    const main = teamRow(view?.rows[0]);
    expect(main).toMatchObject({
      decision: "WIN",
      main: true,
      versus: null,
      ratingChange: null,
      vod: { url: "https://www.twitch.tv/videos/1?t=10s", subOnly: true },
    });
    const other = teamRow(view?.rows[1]);
    expect(other.main).toBe(false);
    expect(other.vod).toBeNull();
    expect(other.versus).toEqual({
      clan1: [],
      team1: ["201-0-2-1.1.1"],
      clan2: [],
      team2: ["201-0-2-1.2.1"],
      matchType: ["_1V1"],
    });
    expect(view?.rows[2]).toEqual({
      kind: "unknown",
      characterId: 3,
      decision: "LOSS",
      main: false,
    });
  });

  it("has no versus links without a main team, nor a match type for all types", () => {
    const [noMain, allTypes] = [
      matchViews(
        [match("2020-01-02T00:00:00Z", [participant(2, "LOSS", TEAM_2)])],
        () => false,
        false,
        ALL_TYPES,
      ),
      matchViews(
        [
          match("2020-01-02T00:00:00Z", [
            participant(1, "WIN", TEAM_1),
            participant(2, "LOSS", TEAM_2),
          ]),
        ],
        MAIN_TEAM_1,
        false,
        ALL_TYPES,
      ),
    ];

    expect(teamRow(noMain[0]?.rows[0]).versus).toBeNull();
    expect(teamRow(allTypes[0]?.rows[1]).versus?.matchType).toEqual([]);
  });

  it("links the versus view's first group to every other team; its teams are all main", () => {
    const from = {
      clan1: [5],
      team1: [],
      clan2: [6],
      team2: [],
      matchType: ["_1V1" as const],
    };
    const [view] = matchViews(
      [
        match("2020-01-02T00:00:00Z", [
          participant(1, "WIN", TEAM_1),
          participant(2, "WIN", TEAM_2),
          participant(3, "LOSS", TEAM_3),
        ]),
      ],
      (ref) => ref.kind === "member" && ref.team.team.id !== 3,
      false,
      { kind: "group", from },
    );

    const [first, second, third] = (view?.rows ?? []).map(teamRow);
    expect(first).toMatchObject({ main: true, versus: null });
    expect(second).toMatchObject({ main: true, versus: null });
    expect(third?.main).toBe(false);
    expect(third?.versus).toEqual({
      ...from,
      clan2: [],
      team2: ["201-0-2-1.3.1"],
    });
  });

  it("shows teams as they were at the match with MMR changes in historical mode", () => {
    const [view] = matchViews(
      [
        match("2020-01-02T00:00:00Z", [
          participant(1, "WIN", TEAM_1, {
            teamState: {
              league: { type: 3, queueType: 201, teamType: 0 },
              tier: 2,
              teamState: {
                dateTime: "2020-01-01T12:00:00Z",
                games: 40,
                wins: 25,
                rating: 2900,
                globalRank: 150,
                teamId: 1,
              },
            },
          }),
        ]),
      ],
      MAIN_TEAM_1,
      true,
      ALL_TYPES,
    );

    const row = teamRow(view?.rows[0]);
    expect(row.ratingChange).toBe(15);
    expect(row.team).toMatchObject({
      rating: 2900,
      wins: 25,
      losses: 15,
      globalRank: 150,
      regionRank: null,
      // Team counts stay current, like legacy.
      globalTeamCount: 1000,
      league: { type: 3 },
      tierType: 2,
      lastPlayed: "2020-01-01T12:00:00Z",
    });
  });
});

describe("checkTeamStates", () => {
  const noLeague: LadderTeamState = {
    tier: 0,
    teamState: {
      dateTime: "2020-01-01T12:00:00Z",
      games: 40,
      rating: 2900,
      teamId: 1,
    },
  };

  it.each<[string, LadderTeamState | null]>([
    ["no state", null],
    ["no league", noLeague],
  ])("rejects a team participant with %s", (_, teamState) => {
    const matches = [
      match("2020-01-02T00:00:00Z", [
        participant(1, "WIN", TEAM_1, { teamState }),
      ]),
    ];

    expect(() => {
      checkTeamStates(matches);
    }).toThrow(
      new MissingTeamStateError({
        decision: "WIN",
        matchId: 1,
        playerCharacterId: 1,
      }),
    );
  });

  it("accepts participants without a team", () => {
    expect(() => {
      checkTeamStates([
        match("2020-01-02T00:00:00Z", [participant(3, "LOSS", null)]),
      ]);
    }).not.toThrow();
  });
});

describe("teamAtMatch", () => {
  it("keeps the current wins and losses without state wins", () => {
    const atMatch = teamAtMatch(
      TEAM_1,
      participant(1, "WIN", TEAM_1, {
        teamState: {
          league: TEAM_1.league,
          teamState: {
            dateTime: "2020-01-01T12:00:00Z",
            games: 40,
            wins: 0,
            rating: 2900,
            teamId: 1,
          },
        },
      }),
    );

    expect(atMatch).toMatchObject({ rating: 2900, wins: 30, losses: 20 });
  });
});

describe("matchLength", () => {
  const offset = SERVER_CONSTANTS.matchDurationOffset;
  const complete = [
    participant(1, "WIN", TEAM_1),
    participant(2, "LOSS", TEAM_2),
  ];

  it.each([
    ["the duration of a complete match", complete, 630, "11m"],
    ["the time to the next match without a duration", complete, null, "10m"],
    [
      "the time to the next match of an incomplete match",
      complete.slice(0, 1),
      630,
      "10m",
    ],
  ])("is %s", (_, participants, duration, expected) => {
    const matches = [
      match("2020-01-02T00:10:00Z", participants, duration),
      match(
        new Date(
          Date.parse("2020-01-02T00:00:00Z") - offset * 1000,
        ).toISOString(),
        complete,
      ),
    ];

    expect(matchLength(matches, 0)).toBe(expected);
  });

  it.each([
    ["the last match", ["2020-01-02T00:10:00Z"]],
    [
      "a match long after the next one",
      ["2020-01-02T03:00:00Z", "2020-01-02T00:00:00Z"],
    ],
  ])("is empty for %s without a duration", (_, dates) => {
    const matches = dates.map((date) => match(date, complete, null));

    expect(matchLength(matches, 0)).toBe("");
  });
});
