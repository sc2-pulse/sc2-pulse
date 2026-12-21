// Titles and descriptions of the ladder and the stats tabs (plan §11.2),
// shared with the server's head tags (Java `AppHeadTexts`, shared cases in
// `test/fixtures/head-texts.json`).

import { enumOfFullName } from "../../core/domain/enumUtil";
import {
  LEAGUE,
  REGION,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../core/domain/enums";
import { getTeamFormatAndTeamTypeString } from "../../core/domain/ladder";
import type { PageHead } from "../../core/domain/pageHead";
import { titleSeasonName } from "../../core/domain/seasons";
import type { Season } from "../../core/queries/seasons";
import type { LadderFilter } from "../../core/queries/stats";
import { LADDER_FILTER_PARAMS, parseLadderFilter } from "./filter";
import { parseLadderParams } from "./model";

const withSeason = (seasonName: string | null) =>
  seasonName === null ? "" : `, ${seasonName}`;

/**
 * Legacy `generateLadderTitle`: "1V1 MMR Ladder, 2025 season 4 (62)
 * (12/2025)".
 *
 * @param viewTitle the tab's title
 * @param seasonName `titleSeasonName`; null if the season is unknown
 */
export function ladderTitle(
  viewTitle: string,
  filter: LadderFilter,
  seasonName: string | null,
): string {
  return (
    getTeamFormatAndTeamTypeString(
      enumOfFullName(filter.queue, TEAM_FORMAT),
      enumOfFullName(filter.teamType, TEAM_TYPE),
    ) +
    ` ${viewTitle}` +
    withSeason(seasonName)
  );
}

/**
 * The fixed legacy `generateLadderDescription` (plan §11.2): "MMR Ladder.
 * Regions: US, EU. Leagues: bronze, gold. Team 1V1, 2025 season 4 (62)
 * (12/2025)."
 */
export function ladderDescription(
  viewTitle: string,
  filter: LadderFilter,
  seasonName: string | null,
): string {
  const regions = Object.values(REGION)
    .filter((region) => filter.regions.includes(region.fullName))
    .map((region) => region.fullName);
  const leagues = Object.values(LEAGUE)
    .filter((league) => filter.leagues.includes(league.fullName))
    .map((league) => league.name);
  return (
    `${viewTitle}. Regions: ${regions.join(", ")}. ` +
    `Leagues: ${leagues.join(", ")}. ` +
    `${enumOfFullName(filter.teamType, TEAM_TYPE).secondaryName} ` +
    enumOfFullName(filter.queue, TEAM_FORMAT).name +
    withSeason(seasonName) +
    "."
  );
}

/**
 * A ladder or stats tab's head for its URL: the view's texts without a valid
 * filter (the bare stats tabs, invalid parameters).
 *
 * @param view the tab's texts without data
 * @param ladder the ladder tab: its parameters, not only the filter
 * @param seasons the seasons; undefined if they failed to load
 */
export function ladderHead(
  view: PageHead,
  search: URLSearchParams,
  ladder: boolean,
  seasons: readonly Season[] | undefined,
  nowMillis: number,
): PageHead {
  if (!LADDER_FILTER_PARAMS.some((name) => search.has(name))) return view;
  let filter: LadderFilter;
  try {
    filter = ladder
      ? parseLadderParams(search).filter
      : parseLadderFilter(search);
  } catch {
    return view;
  }
  const seasonName =
    seasons === undefined
      ? null
      : titleSeasonName(seasons, filter.season, nowMillis);
  return {
    title: ladderTitle(view.title, filter, seasonName),
    description: ladderDescription(view.title, filter, seasonName),
  };
}
