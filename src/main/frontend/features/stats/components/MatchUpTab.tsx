import { useQueries } from "@tanstack/react-query";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import { isTouchDevice } from "../../../core/browser/environment";
import type { ChartTable } from "../../../core/charts/datasets";
import { enumOfFullName } from "../../../core/domain/enumUtil";
import {
  LEAGUE,
  LEAGUE_TIER,
  LOADING_STATUS,
  RACE,
  TEAM_FORMAT,
  type LoadingStatus,
} from "../../../core/domain/enums";
import {
  balanceReportQuery,
  type LadderMapStatsFilm,
} from "../../../core/queries/stats";
import {
  STATS_MATCH_UP_COLOR,
  STATS_MATCH_UP_CROSS_TIER,
  STATS_MATCH_UP_GROUP_DURATION,
  STATS_MATCH_UP_HIGHLIGHT,
  STATS_MATCH_UP_LEAGUE,
  STATS_MATCH_UP_RACE_PROTOSS,
  STATS_MATCH_UP_RACE_RANDOM,
  STATS_MATCH_UP_RACE_TERRAN,
  STATS_MATCH_UP_RACE_ZERG,
  STATS_MATCH_UP_WIN_RATE_FOV,
  STATS_MATCH_UP_WIN_RATE_HIGHLIGHT_THRESHOLD,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { Chart } from "../../../ui/chart/Chart";
import type { ChartSpec } from "../../../ui/chart/chartConfig";
import { classNames } from "../../../ui/classNames";
import { Collapse, collapseTriggerProps } from "../../../ui/Collapse";
import { Combobox } from "../../../ui/Combobox";
import { useFormats } from "../../../ui/formats";
import { RACE_ICON_CLASSES } from "../../../ui/icons";
import { InfoIcon } from "../../../ui/InfoIcon";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useSettingState } from "../../../ui/settings";
import { useResolvedTheme } from "../../../ui/theme";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import type { StatsShown } from "../controller";
import {
  crossTierValues,
  DEFAULT_GROUP_DURATION,
  DEFAULT_WIN_RATE_FOV,
  DEFAULT_WIN_RATE_HIGHLIGHT_THRESHOLD,
  durationSeriesColor,
  matchUpDuration,
  matchUpStatsAvailable,
  matchUpSummary,
  mergeFilms,
  parseLeagueAndTiers,
  resolveFilms,
  winRateFov,
  type MatchUpDuration,
} from "../model/matchUp";
import { matchUpMatrix, matrixHighlight } from "../model/matrix";
import type { StatsTabProps } from "./ActivityTab";
import { MatchUpMatrix } from "./MatchUpMatrix";
import { useStatsShown } from "./statsData";

const FORM_ID = "stats-match-up-form";

/** Legacy option order: leagues from the highest, then tiers. */
const LEAGUE_OPTIONS = Object.values(LEAGUE)
  .toReversed()
  .flatMap((league) =>
    Object.values(LEAGUE_TIER)
      .filter(
        (tier) => league !== LEAGUE.GRANDMASTER || tier === LEAGUE_TIER.FIRST,
      )
      .map((tier) => ({
        value: `${String(league.code)},${String(tier.code)}`,
        label:
          league === LEAGUE.GRANDMASTER
            ? league.name
            : `${league.name} ${tier.name}`,
      })),
  );
const LEAGUE_OPTION_ORDER = new Map(
  LEAGUE_OPTIONS.map((option, index) => [option.value, index]),
);

const DURATION_CHART: Omit<ChartSpec, "yTitle"> = {
  kind: "line",
  stacked: false,
  xType: "category",
  zoom: null,
  xTitle: "Match duration, minutes",
};

const CROSS_TIER_INFO =
  "Disabled: all match participants were in the target tier. Enabled: at " +
  "least one match participant was in the target tier. Doesn't work with " +
  "multiple tiers.";
const FOV_INFO = `Y scales length of the win rate/duration chart, starting from 50 in both directions. 0 is auto FoV based on data. Default: ${String(DEFAULT_WIN_RATE_FOV)}`;
const GROUP_DURATION_INFO = `Duration of chart groups(points), minutes. Low duration provides fine grained stats, but smaller sample size. High duration provides generalized stats and larger sample size. Default: ${String(DEFAULT_GROUP_DURATION)}`;
const THRESHOLD_INFO = `Deviation from 50 at which the highlight is set to 100% intensity. For example 5 threshold means that win rates of 45% and below and 55% and above will be highlighted with max intensity. Default: ${String(DEFAULT_WIN_RATE_HIGHLIGHT_THRESHOLD)}`;

/** Stored in option order, like legacy `option:checked`. */
function sortLeagues(values: readonly string[]): string[] {
  return [...values].sort(
    (a, b) =>
      (LEAGUE_OPTION_ORDER.get(a) ?? 0) - (LEAGUE_OPTION_ORDER.get(b) ?? 0),
  );
}

const noSubscription = () => () => undefined;

/**
 * The value while the input is valid, otherwise the last valid one (legacy
 * ignored invalid input).
 */
function useLastValid(value: number, valid: boolean): number {
  const [last, setLast] = useState(value);
  if (valid && value !== last) setLast(value);
  return valid ? value : last;
}

function inRange(value: number, min: number, max: number, step: number) {
  return (
    Number.isFinite(value) &&
    value >= min &&
    value <= max &&
    Number.isInteger((value - min) / step)
  );
}

function reportValidity(event: ChangeEvent<HTMLInputElement>): void {
  event.currentTarget.form?.reportValidity();
}

// Legacy `#stats-match-up`: match-up win rates by map and duration of the
// selected league tiers, loaded when the tab is shown.
export function MatchUpTab({ controller }: StatsTabProps) {
  const shown = useStatsShown(controller);
  return <MatchUp shown={shown} />;
}

function MatchUp({ shown }: { shown: StatsShown | null }) {
  const touch = useSyncExternalStore(
    noSubscription,
    isTouchDevice,
    () => false,
  );
  const [formOpen, setFormOpen] = useState<boolean | null>(null);
  // Collapsed on mobile (legacy `data-collapse-on="mobile"`).
  const open = formOpen ?? !touch;
  const [leagues, setLeagues] = useSettingState(STATS_MATCH_UP_LEAGUE);
  const orderedLeagues = useMemo(() => sortLeagues(leagues), [leagues]);
  const [crossTier, setCrossTier] = useSettingState(STATS_MATCH_UP_CROSS_TIER);
  const [fovText, setFovText] = useSettingState(STATS_MATCH_UP_WIN_RATE_FOV);
  const [durationText, setDurationText] = useSettingState(
    STATS_MATCH_UP_GROUP_DURATION,
  );
  const [highlight, setHighlight] = useSettingState(STATS_MATCH_UP_HIGHLIGHT);
  const [thresholdText, setThresholdText] = useSettingState(
    STATS_MATCH_UP_WIN_RATE_HIGHLIGHT_THRESHOLD,
  );
  const [color, setColor] = useSettingState(STATS_MATCH_UP_COLOR);
  const terran = useSettingState(STATS_MATCH_UP_RACE_TERRAN);
  const protoss = useSettingState(STATS_MATCH_UP_RACE_PROTOSS);
  const zerg = useSettingState(STATS_MATCH_UP_RACE_ZERG);
  const random = useSettingState(STATS_MATCH_UP_RACE_RANDOM);
  const raceStates = [
    [RACE.TERRAN, terran],
    [RACE.PROTOSS, protoss],
    [RACE.ZERG, zerg],
    [RACE.RANDOM, random],
  ] as const;

  const fovInput = Number.parseInt(fovText === "" ? "15" : fovText, 10);
  const fov = useLastValid(fovInput, inRange(fovInput, 0, 50, 1));
  const durationInput =
    Number.parseInt(durationText, 10) || DEFAULT_GROUP_DURATION;
  const groupDuration = useLastValid(
    durationInput,
    inRange(durationInput, 2, 10, 1),
  );
  const thresholdInput =
    Number.parseFloat(thresholdText) || DEFAULT_WIN_RATE_HIGHLIGHT_THRESHOLD;
  const threshold = useLastValid(
    thresholdInput,
    inRange(thresholdInput, 0.5, 50, 0.5),
  );

  const leagueAndTiers = useMemo(
    () => parseLeagueAndTiers(orderedLeagues),
    [orderedLeagues],
  );
  const races = raceStates
    .filter(([, [checked]]) => checked)
    .map(([race]) => race.fullName);

  return (
    <>
      <h3>
        <a
          {...collapseTriggerProps(FORM_ID, open)}
          className={classNames("c-dropdown", !open && "collapsed")}
          href={`#${FORM_ID}`}
          role="button"
          onClick={(event) => {
            event.preventDefault();
            setFormOpen(!open);
          }}
        >
          {/* Legacy markup ends with a space before the arrow. */}
          {"Match-up stats "}
        </a>
      </h3>
      <Collapse open={open} id={FORM_ID}>
        <form
          className="form-inline d-flex form-flex form-group-column flex-wrap-gap row-gap-1-5 justify-content-center mb-3"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <div className="form-group d-flex flex-wrap-gap-05 w-100">
            <fieldset className="form-group d-flex flex-wrap-gap-05 w-100">
              <label htmlFor="stats-match-up-league">League</label>
              <Combobox
                id="stats-match-up-league"
                options={LEAGUE_OPTIONS}
                value={orderedLeagues}
                onChange={(values) => {
                  setLeagues(sortLeagues(values));
                }}
              />
            </fieldset>
          </div>
          <div className="d-flex flex-wrap-gap form-group-container">
            {raceStates.map(([race, state]) => (
              <RaceCheckbox
                key={race.fullName}
                raceName={race.fullName}
                iconClassName={RACE_ICON_CLASSES.get(race) ?? ""}
                state={state}
              />
            ))}
          </div>
          <div className="d-flex flex-wrap-gap form-group-container">
            <div className="form-group checkbox d-flex align-items-center flex-wrap-gap-05">
              <input
                id="stats-match-up-cross-tier"
                type="checkbox"
                name="cross-tier"
                disabled={orderedLeagues.length !== 1}
                checked={crossTier}
                onChange={(event) => {
                  setCrossTier(event.currentTarget.checked);
                }}
              />
              <label
                className="form-check-label d-flex gap-tiny"
                htmlFor="stats-match-up-cross-tier"
              >
                Cross-tier
                <InfoIcon
                  text={CROSS_TIER_INFO}
                  className={null}
                  alt={CROSS_TIER_INFO}
                />
              </label>
            </div>
          </div>
          <div className="d-flex flex-wrap-gap form-group-container">
            <fieldset className="form-group short d-flex flex-wrap-gap-05">
              <label
                htmlFor="stats-match-up-win-rate-fov"
                className="d-flex gap-tiny"
              >
                Win% FoV
                <InfoIcon text={FOV_INFO} className={null} alt={FOV_INFO} />
              </label>
              <input
                id="stats-match-up-win-rate-fov"
                className="form-control"
                type="number"
                min="0"
                max="50"
                required
                value={fovText}
                onChange={(event) => {
                  setFovText(event.currentTarget.value);
                  reportValidity(event);
                }}
              />
            </fieldset>
            <fieldset className="form-group short d-flex flex-wrap-gap-05">
              <label
                htmlFor="stats-match-up-group-duration"
                className="d-flex gap-tiny"
              >
                Step duration
                <InfoIcon
                  text={GROUP_DURATION_INFO}
                  className={null}
                  alt={GROUP_DURATION_INFO}
                />
              </label>
              <input
                id="stats-match-up-group-duration"
                className="form-control"
                type="number"
                min="2"
                max="10"
                required
                value={durationText}
                onChange={(event) => {
                  setDurationText(event.currentTarget.value);
                  reportValidity(event);
                }}
              />
            </fieldset>
          </div>
          <div className="d-flex flex-wrap-gap form-group-container">
            <div className="form-group d-flex flex-wrap-gap-05">
              <label htmlFor="stats-match-up-highlight">Highlight</label>
              <select
                id="stats-match-up-highlight"
                className="form-control"
                value={highlight}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (value === "win-rate" || value === "games")
                    setHighlight(value);
                }}
              >
                <option value="win-rate">Win rate</option>
                <option value="games">Games</option>
              </select>
            </div>
            <fieldset className="form-group short d-flex flex-wrap-gap-05">
              <label
                htmlFor="stats-match-up-win-rate-highlight-threshold"
                className="d-flex gap-tiny"
              >
                Win% threshold
                <InfoIcon
                  text={THRESHOLD_INFO}
                  className={null}
                  alt={THRESHOLD_INFO}
                />
              </label>
              <input
                id="stats-match-up-win-rate-highlight-threshold"
                className="form-control"
                type="number"
                min="0.5"
                max="50"
                step="0.5"
                required
                disabled={highlight !== "win-rate"}
                value={thresholdText}
                onChange={(event) => {
                  setThresholdText(event.currentTarget.value);
                  reportValidity(event);
                }}
              />
            </fieldset>
            <div className="form-group d-flex flex-wrap-gap-05">
              <label htmlFor="stats-match-up-color">Color</label>
              <select
                id="stats-match-up-color"
                className="form-control"
                disabled={highlight !== "win-rate"}
                value={color}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (value === "red-green" || value === "race")
                    setColor(value);
                }}
              >
                <option value="red-green">Red/Green</option>
                <option value="race">Race</option>
              </select>
            </div>
          </div>
        </form>
      </Collapse>
      <div>
        <MatchUpData
          shown={shown}
          leagueAndTiers={leagueAndTiers}
          crossTier={crossTierValues(leagueAndTiers, crossTier)}
          races={races}
          groupDuration={groupDuration}
          fov={fov}
          highlight={matrixHighlight(
            highlight === "win-rate" ? "winRate" : "games",
            threshold,
            color === "race",
          )}
        />
        <aside>
          <p>These stats are calculated using the following rules:</p>
          <dl>
            <dt>Top% based leagues are used</dt>
            <dd>
              There are no demotions(excluding GM) in SC2, and league borders
              are often broken, so I use real top% leagues to mitigate these
              issues.
            </dd>
            <dt>Only valid matches are used</dt>
            <dd>
              Match history reconstruction is not an easy process, some matches
              may be missing or contain invalid data. Only valid data is used,
              so the game numbers will be much lower than the actual global game
              count, but the data set should be large enough to derive the stats
              from it.
            </dd>
            <dt>First week of the season is skipped</dt>
            <dd>
              The ladder is very volatile at the beginning of new season and it
              is hard to determine players&apos; leagues.
            </dd>
            <dt>Match duration uses approximate values</dt>
            <dd>
              There is no way to get the exact match duration via the API, so I
              use match and MMR history of all match participants to calculate
              approximate duration.
            </dd>
          </dl>
        </aside>
      </div>
    </>
  );
}

interface RaceCheckboxProps {
  raceName: string;
  iconClassName: string;
  state: readonly [boolean, (value: boolean) => void];
}

function RaceCheckbox({ raceName, iconClassName, state }: RaceCheckboxProps) {
  const [checked, setChecked] = state;
  const id = `stats-match-up-race-${raceName}`;
  return (
    <div className="form-group checkbox d-flex align-items-center flex-wrap-gap-05">
      <input
        id={id}
        type="checkbox"
        name="race"
        value={raceName}
        checked={checked}
        onChange={(event) => {
          setChecked(event.currentTarget.checked);
        }}
      />
      <label className="form-check-label" htmlFor={id} aria-label={raceName}>
        <div className={`${iconClassName} form-font`} title={raceName} />
      </label>
    </div>
  );
}

interface MatchUpDataProps {
  shown: StatsShown | null;
  leagueAndTiers: ReturnType<typeof parseLeagueAndTiers>;
  crossTier: readonly boolean[];
  races: readonly ("TERRAN" | "PROTOSS" | "ZERG" | "RANDOM")[];
  groupDuration: number;
  fov: number;
  highlight: ReturnType<typeof matrixHighlight>;
}

function MatchUpData({
  shown,
  leagueAndTiers,
  crossTier,
  races,
  groupDuration,
  fov,
  highlight,
}: MatchUpDataProps) {
  const client = useApiClient();
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const filter = shown?.filter;
  const available =
    filter !== undefined &&
    matchUpStatsAvailable(enumOfFullName(filter.queue, TEAM_FORMAT));
  const result = useQueries({
    queries:
      filter === undefined || !available
        ? []
        : leagueAndTiers.map(({ league, tier }) => ({
            ...balanceReportQuery(client, {
              season: filter.season,
              queue: filter.queue,
              teamType: filter.teamType,
              // Deviation: legacy never sent the ladder form's regions
              // (`urlParams.get("us")` is always null).
              regions: filter.regions,
              league: league.fullName,
              tier: tier.fullName,
              crossTier,
              races,
            }),
            enabled: active,
            staleTime: Infinity,
          })),
    // Plain values: the combined result is structurally shared (copied).
    combine: (results) => ({
      states: results.map(({ isError, isSuccess, isFetching }) => ({
        isError,
        isSuccess,
        isFetching,
      })),
      films: results.flatMap((r) => (r.data === undefined ? [] : [r.data])),
    }),
  });
  const status: LoadingStatus =
    filter === undefined
      ? LOADING_STATUS.NONE
      : !available
        ? LOADING_STATUS.COMPLETE
        : leagueAndTiers.length === 0
          ? LOADING_STATUS.NONE
          : loadingStatus(result.states);
  return (
    <div
      ref={ref}
      id="stats-match-up-container"
      className={`container-loading ${status.className}`}
    >
      {(status === LOADING_STATUS.IN_PROGRESS ||
        status === LOADING_STATUS.ERROR) && (
        <LoadingIndicator status={status} />
      )}
      {status === LOADING_STATUS.COMPLETE && (
        <MatchUpView
          films={result.films}
          groupDuration={groupDuration}
          fov={fov}
          highlight={highlight}
        />
      )}
    </div>
  );
}

function loadingStatus(
  results: readonly {
    isError: boolean;
    isSuccess: boolean;
    isFetching: boolean;
  }[],
): LoadingStatus {
  if (results.some((r) => r.isError)) return LOADING_STATUS.ERROR;
  if (results.length > 0 && results.every((r) => r.isSuccess))
    return LOADING_STATUS.COMPLETE;
  // Disabled (inactive tab) queries are pending without fetching.
  return results.some((r) => r.isFetching)
    ? LOADING_STATUS.IN_PROGRESS
    : LOADING_STATUS.NONE;
}

interface MatchUpViewProps {
  films: readonly LadderMapStatsFilm[];
  groupDuration: number;
  fov: number;
  highlight: ReturnType<typeof matrixHighlight>;
}

function durationTable(
  duration: MatchUpDuration,
  parameter: "winRate" | "games",
): ChartTable<string> {
  return {
    headers: duration.series.map((s) => s.name),
    rowHeaders: duration.labels,
    values: duration.series.map((s) => s[parameter]),
    colors: duration.series.map(durationSeriesColor),
  };
}

function MatchUpView({
  films,
  groupDuration,
  fov,
  highlight,
}: MatchUpViewProps) {
  const theme = useResolvedTheme();
  const formats = useFormats();
  const resolved = useMemo(() => {
    const film = mergeFilms(films);
    return film === null ? null : resolveFilms(film);
  }, [films]);
  const matrix = useMemo(
    () => (resolved === null ? null : matchUpMatrix(matchUpSummary(resolved))),
    [resolved],
  );
  const duration = useMemo(
    () => (resolved === null ? null : matchUpDuration(resolved, groupDuration)),
    [resolved, groupDuration],
  );
  const winRateTable = useMemo(
    () => (duration === null ? null : durationTable(duration, "winRate")),
    [duration],
  );
  const gamesTable = useMemo(
    () => (duration === null ? null : durationTable(duration, "games")),
    [duration],
  );
  if (
    matrix === null ||
    duration === null ||
    winRateTable === null ||
    gamesTable === null ||
    duration.series.length === 0
  )
    return <p className="text-danger">Stats not found</p>;
  const yFov = winRateFov(fov, duration.series);
  return (
    <>
      <MatchUpMatrix
        matrix={matrix}
        highlight={highlight}
        theme={theme}
        formats={formats}
      />
      <div className="row no-gutters">
        <section className="col-lg-6 mb-3">
          <h4>Win rate, distribution by game duration</h4>
          <Chart
            id="stats-map-film-duration-win-rate"
            spec={{ ...DURATION_CHART, yTitle: "Win rate", yLine: 50 }}
            table={winRateTable}
            yRange={{ min: 50 - yFov, max: 50 + yFov }}
          />
        </section>
        <section className="col-lg-6 mb-3">
          <h4>Game count, distribution by game duration</h4>
          <Chart
            id="stats-map-film-duration-games"
            spec={{ ...DURATION_CHART, yTitle: "Games" }}
            table={gamesTable}
          />
        </section>
      </div>
    </>
  );
}
