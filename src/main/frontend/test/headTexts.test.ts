import { describe, expect, it } from "vitest";
import { SERVER_CONSTANTS } from "../core/config/serverConstants";
import {
  viewHead,
  type AppViewId,
  type PageHead,
} from "../core/domain/pageHead";
import { titleSeasonName } from "../core/domain/seasons";
import type { LadderTeamMember } from "../core/queries/characters";
import type { GroupEntities } from "../core/queries/group";
import type { SeasonStatePeriod } from "../core/queries/seasonState";
import type { Season } from "../core/queries/seasons";
import type { LadderFilter } from "../core/queries/stats";
import type { LadderTeam } from "../core/queries/teams";
import type { Versus } from "../core/queries/versus";
import { characterHead } from "../features/character";
import { groupHead } from "../features/group";
import { ladderDescription, ladderTitle } from "../features/ladder";
import { onlineTitle } from "../features/online";
import { sortTeamsByRating, teamMmrHead } from "../features/team-mmr";
import { versusHead } from "../features/versus";
import sharedCases from "./fixtures/head-texts.json";

/** A shared case; the API bodies are partial, the builders read these. */
interface HeadCase {
  readonly name: string;
  readonly kind: string;
  readonly title: string;
  readonly description?: string;
  readonly tab?: string;
  readonly member?: LadderTeamMember;
  readonly group?: GroupEntities;
  readonly clans1?: Versus["clansGroup1"];
  readonly teams1?: Versus["teamsGroup1"];
  readonly clans2?: Versus["clansGroup2"];
  readonly teams2?: Versus["teamsGroup2"];
  readonly teams?: readonly LadderTeam[];
  readonly queue?: LadderFilter["queue"];
  readonly teamType?: LadderFilter["teamType"];
  readonly regions?: LadderFilter["regions"];
  readonly leagues?: LadderFilter["leagues"];
  readonly season?: number;
  readonly seasons?: readonly Season[];
  readonly now?: number;
  readonly to?: number;
  readonly period?: SeasonStatePeriod;
}

const CASES = sharedCases.cases as unknown as readonly HeadCase[];

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("Missing case field");
  return value;
}

function isAppViewId(id: string): id is AppViewId {
  return id in SERVER_CONSTANTS.appViews;
}

function tabTitle({ tab }: HeadCase): string {
  if (tab === undefined || !isAppViewId(tab))
    throw new Error(`Unknown view ${String(tab)}`);
  return viewHead(tab).title;
}

const ALL_REGIONS: LadderFilter["regions"] = ["US", "EU", "KR", "CN"];
const ALL_LEAGUES: LadderFilter["leagues"] = [
  "BRONZE",
  "SILVER",
  "GOLD",
  "PLATINUM",
  "DIAMOND",
  "MASTER",
  "GRANDMASTER",
];

function head(testCase: HeadCase): Partial<PageHead> {
  switch (testCase.kind) {
    case "character":
      return characterHead(required(testCase.member), tabTitle(testCase));
    case "group":
      return groupHead(required(testCase.group), tabTitle(testCase));
    case "versus": {
      const versus: Versus = {
        clansGroup1: required(testCase.clans1),
        teamsGroup1: required(testCase.teams1),
        clansGroup2: required(testCase.clans2),
        teamsGroup2: required(testCase.teams2),
        summary: { matches: 0, wins: 0, losses: 0 },
        matches: { navigation: {}, result: [] },
      };
      // The fixture's lists are in the URL's order.
      return versusHead(versus, {
        clan1: versus.clansGroup1.map((clan) => clan.id ?? 0),
        team1: [],
        clan2: versus.clansGroup2.map((clan) => clan.id ?? 0),
        team2: [],
        matchType: [],
      });
    }
    case "teamHistory":
      return teamMmrHead(sortTeamsByRating(required(testCase.teams)));
    case "ladder": {
      const regions = required(testCase.regions);
      const leagues = required(testCase.leagues);
      const filter: LadderFilter = {
        season: required(testCase.season),
        queue: required(testCase.queue),
        teamType: required(testCase.teamType),
        regions: regions.length === 0 ? ALL_REGIONS : regions,
        leagues: leagues.length === 0 ? ALL_LEAGUES : leagues,
      };
      const seasonName = titleSeasonName(
        required(testCase.seasons),
        filter.season,
        required(testCase.now),
      );
      const title = tabTitle(testCase);
      return {
        title: ladderTitle(title, filter, seasonName),
        description: ladderDescription(title, filter, seasonName),
      };
    }
    case "online":
      return {
        title: onlineTitle(viewHead("online").title, {
          to: required(testCase.to),
          period: required(testCase.period),
        }),
      };
    default:
      throw new Error(`Unknown kind ${testCase.kind}`);
  }
}

// The server runs the same cases (AppHeadTextsTest): a direct load's head
// tags and the app's title after client navigation agree.
describe("page heads (shared cases)", () => {
  it.each(CASES)("$kind: $name", (testCase) => {
    const actual = head(testCase);
    expect(actual.title).toBe(testCase.title);
    if (testCase.description !== undefined)
      expect(actual.description).toBe(testCase.description);
  });
});
