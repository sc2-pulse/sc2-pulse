// The team search (legacy TeamUtil.js): a fuzzy search of recently active
// teams.

import { z } from "zod";
import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import { LEAGUE, RACE, REGION, TEAM_FORMAT } from "../../core/domain/enums";
import { integerParam, parseUrlParams } from "../../core/domain/urlParams";
import type { LadderTeam, RecentTeamsQuery } from "../../core/queries/teams";
import {
  TEAM_SEARCH_LEAGUE,
  TEAM_SEARCH_QUEUE,
} from "../../core/settings/keys";

type Queue = RecentTeamsQuery["queue"];
type League = RecentTeamsQuery["league"];
type Race = NonNullable<RecentTeamsQuery["race"]>;
type Region = NonNullable<RecentTeamsQuery["region"]>;

/** A team search; null filters are not applied. */
export interface TeamSearchParams {
  readonly queue: Queue;
  readonly league: League;
  readonly race: Race | null;
  readonly region: Region | null;
  readonly ratingMin: number | null;
  readonly ratingMax: number | null;
  readonly winsMin: number | null;
  readonly winsMax: number | null;
}

/** Legacy `TeamUtil.TEAM_SEARCH_MMR_OFFSET`. */
export const TEAM_SEARCH_MMR_OFFSET = 50;
/** Legacy `TeamUtil.TEAM_SEARCH_GAMES_OFFSET`. */
export const TEAM_SEARCH_GAMES_OFFSET = 2;
/** The wins input's max. */
export const TEAM_SEARCH_WINS_MAX = 9999;

const QUEUES = Object.values(TEAM_FORMAT).map((format) => format.fullName);
const LEAGUES = Object.values(LEAGUE).map((league) => league.fullName);
const RACES = Object.values(RACE).map((race) => race.fullName);
const REGIONS = Object.values(REGION).map((region) => region.fullName);

/** Empty for any race or region, like the form's "All" option. */
const ANY = "";

const SELECT_SHAPE = {
  queue: z.enum(QUEUES),
  league: z.enum(LEAGUES),
  /** Left out when disabled (not a 1v1 queue). */
  race: z.enum([ANY, ...RACES]).optional(),
  region: z.enum([ANY, ...REGIONS]).optional(),
};

/** HTML's valid floating-point number: what number inputs submit. */
const NUMBER_PATTERN = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;

/**
 * A number input: empty or an integer in its range. 0 is no filter, like
 * legacy (`parseInt` is falsy).
 */
function numberInput(max: number) {
  return z
    .string()
    .refine((value) => {
      if (value === "") return true;
      if (!NUMBER_PATTERN.test(value)) return false;
      const number = Number(value);
      return Number.isInteger(number) && number >= 0 && number <= max;
    })
    .transform((value) => (value === "" ? 0 : Number(value)))
    .optional();
}

/** The form's fields (`FormData`). */
const FORM_SCHEMA = z.object({
  ...SELECT_SHAPE,
  rating: numberInput(SERVER_CONSTANTS.teamRatingMax),
  wins: numberInput(TEAM_SEARCH_WINS_MAX),
});

/**
 * `?type=team-search` links: the request's filters. Legacy links carry
 * `recent`, empty `rating`/`wins` and the sort as a second `wins`; those are
 * ignored like any unknown parameter.
 */
const URL_SCHEMA = z.object({
  ...SELECT_SHAPE,
  ratingMin: integerParam.optional(),
  ratingMax: integerParam.optional(),
  winsMin: integerParam.optional(),
  winsMax: integerParam.optional(),
});

function anyToNull<T extends string>(value: T | typeof ANY | undefined) {
  return value === undefined || value === ANY ? null : value;
}

/**
 * The search of a `?type=team-search` link.
 *
 * @throws InvalidUrlParamsError for invalid values, e.g. `league=XX`
 */
export function parseTeamSearchParams(
  search: URLSearchParams,
): TeamSearchParams {
  const params = parseUrlParams(URL_SCHEMA, search);
  return {
    queue: params.queue,
    league: params.league,
    race: anyToNull(params.race),
    region: anyToNull(params.region),
    ratingMin: params.ratingMin ?? null,
    ratingMax: params.ratingMax ?? null,
    winsMin: params.winsMin ?? null,
    winsMax: params.winsMax ?? null,
  };
}

/**
 * The search of the form's fields. Legacy `TeamUtil.fuzzyTeamSearchParams`:
 * MMR ± {@link TEAM_SEARCH_MMR_OFFSET} (at least 1), wins down to
 * {@link TEAM_SEARCH_GAMES_OFFSET} fewer (at least 0).
 *
 * @throws InvalidUrlParamsError for invalid values
 */
export function parseTeamSearchForm(fields: URLSearchParams): TeamSearchParams {
  const form = parseUrlParams(FORM_SCHEMA, fields);
  const rating = form.rating ?? 0;
  const wins = form.wins ?? 0;
  return {
    queue: form.queue,
    league: form.league,
    race: anyToNull(form.race),
    region: anyToNull(form.region),
    ratingMin:
      rating === 0 ? null : Math.max(rating - TEAM_SEARCH_MMR_OFFSET, 1),
    ratingMax: rating === 0 ? null : rating + TEAM_SEARCH_MMR_OFFSET,
    winsMin: wins === 0 ? null : Math.max(wins - TEAM_SEARCH_GAMES_OFFSET, 0),
    winsMax: wins === 0 ? null : wins,
  };
}

/** The request: the applied filters only. */
export function recentTeamsRequest(params: TeamSearchParams): RecentTeamsQuery {
  const query: RecentTeamsQuery = {
    queue: params.queue,
    league: params.league,
  };
  if (params.region !== null) query.region = params.region;
  if (params.race !== null) query.race = params.race;
  if (params.ratingMin !== null) query.ratingMin = params.ratingMin;
  if (params.ratingMax !== null) query.ratingMax = params.ratingMax;
  if (params.winsMin !== null) query.winsMin = params.winsMin;
  if (params.winsMax !== null) query.winsMax = params.winsMax;
  return query;
}

/** The URL params of a search: its applied filters. */
export function teamSearchUrlParams(params: TeamSearchParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(recentTeamsRequest(params)))
    search.append(name, String(value));
  return search;
}

/** The team search route's parameter names. */
export const TEAM_SEARCH_URL_PARAMS: readonly string[] = Object.keys(
  URL_SCHEMA.shape,
);

/** Whether a URL has no search parameter: the bare route. */
function isBareTeamSearch(search: URLSearchParams): boolean {
  return !TEAM_SEARCH_URL_PARAMS.some((name) => search.has(name));
}

/**
 * The team search route's URL in canonical form; empty for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function canonicalTeamSearch(search: URLSearchParams): URLSearchParams {
  return isBareTeamSearch(search)
    ? new URLSearchParams()
    : teamSearchUrlParams(parseTeamSearchParams(search));
}

/** The form's defaults. */
const DEFAULT_TEAM_SEARCH: TeamSearchParams = {
  queue: TEAM_SEARCH_QUEUE.defaultValue,
  league: TEAM_SEARCH_LEAGUE.defaultValue,
  race: null,
  region: null,
  ratingMin: null,
  ratingMax: null,
  winsMin: null,
  winsMax: null,
};

/** The search that the bare route opens. */
export function defaultTeamSearch(): URLSearchParams {
  return teamSearchUrlParams(DEFAULT_TEAM_SEARCH);
}

/**
 * The search of the route's URL; null for the bare route.
 *
 * @throws InvalidUrlParamsError
 */
export function teamSearchOfUrl(
  search: URLSearchParams,
): TeamSearchParams | null {
  return isBareTeamSearch(search) ? null : parseTeamSearchParams(search);
}

/** The form's fields as typed; empty: not set. */
export type TeamSearchFields = Readonly<
  Record<"queue" | "league" | "race" | "region" | "rating" | "wins", string>
>;

/** Race filters apply to 1v1 only (legacy `data-state-link-values`). */
export function hasRaceFilter({ queue }: Pick<TeamSearchFields, "queue">) {
  return queue === TEAM_FORMAT._1V1.fullName;
}

/**
 * The search of the form's fields.
 *
 * @throws InvalidUrlParamsError for invalid values
 */
export function submittedTeamSearch(
  fields: TeamSearchFields,
): TeamSearchParams {
  const submitted = new URLSearchParams(fields);
  if (!hasRaceFilter(fields)) submitted.delete("race");
  return parseTeamSearchForm(submitted);
}

/**
 * The form's fields of a search; without one, the default search's. The MMR
 * and wins of a link that the form can't have made are left out.
 */
export function teamSearchFields(
  params: TeamSearchParams | null,
): TeamSearchFields {
  const {
    queue,
    league,
    race,
    region,
    ratingMin,
    ratingMax,
    winsMin,
    winsMax,
  } = params ?? DEFAULT_TEAM_SEARCH;
  const rating = (ratingMax ?? 0) - TEAM_SEARCH_MMR_OFFSET;
  const wins = winsMax ?? 0;
  const isFormRating =
    rating > 0 && ratingMin === Math.max(rating - TEAM_SEARCH_MMR_OFFSET, 1);
  const isFormWins =
    wins > 0 && winsMin === Math.max(wins - TEAM_SEARCH_GAMES_OFFSET, 0);
  return {
    queue,
    league,
    race: race ?? ANY,
    region: region ?? ANY,
    rating: isFormRating ? String(rating) : "",
    wins: isFormWins ? String(wins) : "",
  };
}

export type TeamSearchSort = "lastPlayedTimestamp" | "rating";

function lastPlayedMillis(team: LadderTeam): number {
  return team.lastPlayed == null
    ? Number.NEGATIVE_INFINITY
    : Date.parse(team.lastPlayed);
}

/**
 * Legacy `TeamUtil.sortTeamSearchModel`: descending by the last game or MMR;
 * teams without a last game go last.
 */
export function sortTeams(
  teams: readonly LadderTeam[],
  sort: TeamSearchSort,
): readonly LadderTeam[] {
  const value =
    sort === "rating" ? (team: LadderTeam) => team.rating : lastPlayedMillis;
  // Two teams without a last game: NaN, equal.
  return teams.toSorted((a, b) => value(b) - value(a) || 0);
}

// Team rows (legacy `TeamUtil.updateTeamsTable`).

/** Legacy `TeamUtil.TEAM_ONLINE_DURATION`. */
export const TEAM_ONLINE_MILLIS = 40 * 60 * 1000;
/** Legacy `TeamUtil.TEAM_OLD_DURATION`. */
export const TEAM_OLD_MILLIS = 14 * 24 * 60 * 60 * 1000;

/** Legacy `TeamUtil.isCheaterTeam`: a member is a confirmed cheater. */
export function isCheaterTeam(team: LadderTeam): boolean {
  return (team.members ?? []).some((member) => member.restrictions === true);
}

/** Wins of decided games in percent; null without decided games. */
export function teamWinRate(team: LadderTeam): number | null {
  const decided = team.wins + team.losses;
  return decided === 0 ? null : (team.wins / decided) * 100;
}

/** "online" within 40 minutes of the last game, "old" after 14 days. */
export function lastPlayedStatus(
  sinceLastPlayedMillis: number,
): "online" | "old" | null {
  if (sinceLastPlayedMillis <= TEAM_ONLINE_MILLIS) return "online";
  if (sinceLastPlayedMillis >= TEAM_OLD_MILLIS) return "old";
  return null;
}
