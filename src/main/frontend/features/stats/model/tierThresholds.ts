// Tier MMR ranges table (legacy StatsUtil `updateLeagueBoundsView`).

import { enumOfId, findEnumOfName } from "../../../core/domain/enumUtil";
import { LEAGUE, REGION, type League } from "../../../core/domain/enums";
import { GRANDMASTER_TEAM_COUNT } from "../../../core/domain/ladder";
import type { TierThresholds } from "../../../core/queries/stats";

export interface TierRow {
  readonly league: League;
  /** 0-based tier id. */
  readonly tier: number;
  /** One cell per region: "min-max", "Top 200" or "" if unknown. */
  readonly cells: readonly string[];
}

export interface TierTable {
  /** Lowercase region names ("us"), in response order. */
  readonly regions: readonly string[];
  readonly rows: readonly TierRow[];
}

function cell(
  thresholds: TierThresholds,
  region: string,
  league: League,
  tier: number,
): string {
  if (league === LEAGUE.GRANDMASTER)
    return `Top ${String(GRANDMASTER_TEAM_COUNT)}`;
  const range = thresholds[region]?.[String(league.code)]?.[String(tier)];
  const [min, max] = range ?? [];
  if (min === undefined || max === undefined || (min === 0 && max === 0))
    return "";
  return `${String(min)}-${String(max)}`;
}

/** Leagues from the highest; grandmaster has one tier. */
export function tierTable(thresholds: TierThresholds): TierTable {
  const regions = Object.keys(thresholds);
  const leagues = [
    ...new Set(
      Object.values(thresholds).flatMap((region) =>
        Object.keys(region).map(Number),
      ),
    ),
  ].sort((a, b) => b - a);
  const rows: TierRow[] = [];
  for (const leagueId of leagues) {
    const league = enumOfId(leagueId, LEAGUE);
    for (const tier of league === LEAGUE.GRANDMASTER ? [0] : [0, 1, 2])
      rows.push({
        league,
        tier,
        cells: regions.map((region) => cell(thresholds, region, league, tier)),
      });
  }
  return {
    regions: regions.map(
      (region) => findEnumOfName(region, REGION)?.name ?? region.toLowerCase(),
    ),
    rows,
  };
}
