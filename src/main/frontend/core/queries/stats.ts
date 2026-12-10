import type { components, paths } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { QueryDefinition } from "./query";

type ActivityParameters = NonNullable<
  paths["/api/stats/activity"]["get"]["parameters"]["query"]
>;
type BalanceReportParameters = NonNullable<
  paths["/api/stats/balance-reports"]["get"]["parameters"]["query"]
>;

export type QueueTypeName = ActivityParameters["queue"];
export type TeamTypeName = ActivityParameters["teamType"];
export type RegionName = NonNullable<ActivityParameters["region"]>[number];
export type LeagueName = NonNullable<ActivityParameters["league"]>[number];
export type LeagueTierName = BalanceReportParameters["tier"];
export type RaceName = NonNullable<BalanceReportParameters["race"]>[number];

export type QueueStats = components["schemas"]["QueueStats"];
export type LadderStatsResult =
  components["schemas"]["MergedLadderSearchStatsResult"];
export type LadderLeagueStats = components["schemas"]["LadderLeagueStats"];
export type LadderMapStatsFilm = components["schemas"]["LadderMapStatsFilm"];
/** MMR ranges: region → league id → tier id → [min, max]. */
export type TierThresholds = Readonly<
  Record<string, Readonly<Record<string, Readonly<Record<string, number[]>>>>>
>;

/** The ladder form's filter (legacy `form-ladder`). */
export interface LadderFilter {
  readonly season: number;
  readonly queue: QueueTypeName;
  readonly teamType: TeamTypeName;
  readonly regions: readonly RegionName[];
  readonly leagues: readonly LeagueName[];
}

/** Per-season player counts of a queue: new/old players, activity tiers. */
export function playerBaseQuery(
  client: ApiClient,
  queue: QueueTypeName,
  teamType: TeamTypeName,
): QueryDefinition<readonly QueueStats[]> {
  return {
    queryKey: ["stats", "player-base", queue, teamType],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/stats/player-base", {
          params: { query: { queue, teamType } },
        }),
      )) ?? [],
  };
}

/** Games and teams of every season by race, region and league. */
export function activityQuery(
  client: ApiClient,
  filter: LadderFilter,
): QueryDefinition<Readonly<Record<string, LadderStatsResult>>> {
  const { queue, teamType, regions, leagues } = filter;
  return {
    queryKey: ["stats", "activity", queue, teamType, regions, leagues],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/stats/activity", {
          params: {
            query: {
              queue,
              teamType,
              region: [...regions],
              league: [...leagues],
            },
          },
        }),
      )) ?? {},
  };
}

/** Team and game counts of the season's leagues by race. */
export function leagueStatsQuery(
  client: ApiClient,
  filter: LadderFilter,
): QueryDefinition<readonly LadderLeagueStats[]> {
  const { season, queue, teamType, regions, leagues } = filter;
  return {
    queryKey: ["stats", "league", season, queue, teamType, regions, leagues],
    queryFn: async () =>
      (await unwrap(
        client.GET(
          "/api/ladder/stats/league/{season}/{queueType}/{teamType}/{regions}/{leagues}",
          {
            params: {
              path: {
                season,
                queueType: queue,
                teamType,
                regions: [...regions],
                leagues: [...leagues],
              },
            },
          },
        ),
      )) ?? [],
  };
}

export function tierThresholdsQuery(
  client: ApiClient,
  filter: LadderFilter,
): QueryDefinition<TierThresholds> {
  const { season, queue, teamType, regions, leagues } = filter;
  return {
    queryKey: [
      "stats",
      "tier-thresholds",
      season,
      queue,
      teamType,
      regions,
      leagues,
    ],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/tier-thresholds", {
          params: {
            query: {
              season,
              queue,
              teamType,
              region: [...regions],
              league: [...leagues],
            },
          },
        }),
      )) ?? {},
  };
}

export interface BalanceReportFilter {
  readonly season: number;
  readonly queue: QueueTypeName;
  readonly teamType: TeamTypeName;
  readonly regions: readonly RegionName[];
  readonly league: LeagueName;
  readonly tier: LeagueTierName;
  readonly crossTier: readonly boolean[];
  readonly races: readonly RaceName[];
}

/** Match-up win rates of a league tier by map and match duration. */
export function balanceReportQuery(
  client: ApiClient,
  filter: BalanceReportFilter,
): QueryDefinition<LadderMapStatsFilm> {
  const { season, queue, teamType, regions, league, tier, crossTier, races } =
    filter;
  return {
    queryKey: [
      "stats",
      "balance-report",
      season,
      queue,
      teamType,
      regions,
      league,
      tier,
      crossTier,
      races,
    ],
    queryFn: async () =>
      (await unwrap(
        client.GET("/api/stats/balance-reports", {
          params: {
            query: {
              season,
              queue,
              teamType,
              region: [...regions],
              league,
              tier,
              crossTier: [...crossTier],
              race: [...races],
            },
          },
        }),
      )) ?? {},
  };
}
