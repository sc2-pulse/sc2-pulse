// Member race display rules ported from legacy TeamUtil.createRacesElem and
// ElementUtil.createSegmentedBar.

import { RACE, type Race } from "./enums";
import { enumOfFullName } from "./enumUtil";

const DEFAULT_MAIN_RACE_THRESHOLD = 75;

export interface RaceShare {
  readonly race: Race;
  readonly games: number;
  /** 0-100 */
  readonly percentage: number;
}

export interface MemberRaces {
  /** The first race of the games object, the server sorts it. */
  readonly favorite: Race;
  /**
   * Every played race, in input order, when the favorite race's share is at
   * or below the main race threshold; null otherwise.
   */
  readonly shares: readonly RaceShare[] | null;
}

/**
 * The `multi-race-main-race-threshold` setting text; legacy parsed it with
 * `parseInt` and used 75 for invalid and zero values.
 */
export function parseMainRaceThreshold(text: string): number {
  return Number.parseInt(text, 10) || DEFAULT_MAIN_RACE_THRESHOLD;
}

/** Null when the member has no played races. */
export function memberRaces(
  raceGames: Readonly<Record<string, number>> | null | undefined,
  mainRaceThreshold: number,
): MemberRaces | null {
  if (raceGames == null) return null;

  const games = Object.entries(raceGames)
    .filter(([, count]) => count > 0)
    .map(([fullName, count]) => ({
      race: enumOfFullName(fullName, RACE),
      games: count,
    }));
  const total = games.reduce((sum, entry) => sum + entry.games, 0);
  const [favorite] = games;
  if (favorite === undefined || total === 0) return null;

  const shares = games.map((entry) => ({
    ...entry,
    percentage: (entry.games / total) * 100,
  }));
  return {
    favorite: favorite.race,
    shares: (favorite.games / total) * 100 <= mainRaceThreshold ? shares : null,
  };
}

/** e.g. "Games: terran: 3 (75.0%), zerg: 1 (25.0%)" */
export function raceSharesTitle(
  shares: readonly RaceShare[],
  metricName: string,
): string {
  return (
    metricName +
    ": " +
    shares
      .map(
        (share) =>
          `${share.race.name}: ${String(share.games)} ` +
          `(${share.percentage.toFixed(1)}%)`,
      )
      .join(", ")
  );
}
