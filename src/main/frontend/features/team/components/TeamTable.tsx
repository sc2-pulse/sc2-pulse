import { Duration } from "luxon";
import type { ReactNode } from "react";
import { LEAGUE, TEAM_FORMAT, TEAM_TYPE } from "../../../core/domain/enums";
import { enumOfId } from "../../../core/domain/enumUtil";
import {
  getTeamFormatAndTeamTypeString,
  type LeagueRange,
} from "../../../core/domain/ladder";
import {
  globalLeagueRange,
  isDefinedRank,
  regionLeagueRange,
  teamHistoryHref,
} from "../../../core/domain/teams";
import { toLargestUnitString } from "../../../core/time/duration";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import type { LadderTeam } from "../../../core/queries/teams";
import { classNames } from "../../../ui/classNames";
import { useFormats } from "../../../ui/formats";
import { LeagueIcons } from "../../../ui/LeagueIcons";
import { Popover } from "../../../ui/Popover";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { Table } from "../../../ui/Table";
import { HintHeader } from "../../../ui/HintHeader";
import { TeamBufferToggle } from "../../../ui/BufferToggle";
import { PlayerLink } from "../../player";
import { isCheaterTeam, lastPlayedStatus, teamWinRate } from "../model";

export interface TeamTableProps {
  /** The `.table-responsive` container's id. */
  containerId?: string;
  id: string;
  className?: string | undefined;
  teams: readonly LadderTeam[];
  /** Epoch millis the teams were loaded at; "last played" is relative to it. */
  loadedAt: number;
  /**
   * The team format column (legacy `data-ladder-format-show`); rows of a new
   * format start a section.
   */
  showFormat?: boolean;
  /** Content before the misc cell's links, e.g. the buffer's group select. */
  miscPrefix?: (team: LadderTeam) => ReactNode;
  /** The rank's top% (legacy `TeamUtil.appendRankInfo`), global by default. */
  rankTopPercentage?: RankTopPercentage;
  /** From this breakpoint on, two members share a line (legacy `multiRow`). */
  membersBreakpoint?: "lg" | "xl" | undefined;
}

/**
 * - global: of the global rank
 * - none: hidden (legacy cursor pages: no page size)
 * - position: of the position among the table's non-cheater teams (legacy
 * page meta of a whole list)
 */
export type RankTopPercentage = "global" | "none" | "position";

/** Top% of each team; undefined: global. */
function topPercentages(
  teams: readonly LadderTeam[],
  mode: RankTopPercentage,
): readonly (number | null | undefined)[] {
  if (mode === "global") return teams.map(() => undefined);
  if (mode === "none") return teams.map(() => null);
  let position = 0;
  return teams.map((team) =>
    isCheaterTeam(team) ? null : (++position / teams.length) * 100,
  );
}

// Legacy `fragments/table :: team` filled by `TeamUtil.updateTeamsTable`.
export function TeamTable({
  containerId,
  id,
  className,
  teams,
  loadedAt,
  showFormat = false,
  miscPrefix,
  rankTopPercentage = "global",
  membersBreakpoint,
}: TeamTableProps) {
  const percentages = topPercentages(teams, rankTopPercentage);
  return (
    <div id={containerId} className="table-responsive">
      <table
        id={id}
        className={classNames("table table-sm table-hover", className)}
      >
        <thead>
          <tr>
            {showFormat && <th scope="col">Format</th>}
            <HintHeader>Rank</HintHeader>
            <th scope="col">MMR</th>
            <HintHeader>League</HintHeader>
            <th scope="col">Region</th>
            <th scope="col">Team</th>
            <HintHeader>Games</HintHeader>
            <th scope="col">Win%</th>
            <HintHeader>Last played</HintHeader>
            <th scope="col">Misc</th>
          </tr>
        </thead>
        <tbody>
          {teams.map((team, index) => (
            // Ids are never null in practice; the index is a fallback.
            <TeamRow
              key={team.id ?? `index-${String(index)}`}
              team={team}
              loadedAt={loadedAt}
              topPercentage={percentages[index]}
              miscPrefix={miscPrefix?.(team)}
              membersBreakpoint={membersBreakpoint}
              className={
                showFormat &&
                index > 0 &&
                teams[index - 1]?.league.queueType !== team.league.queueType
                  ? "section-splitter"
                  : undefined
              }
              leadingCells={
                showFormat && (
                  <td>
                    {getTeamFormatAndTeamTypeString(
                      enumOfId(team.league.queueType, TEAM_FORMAT),
                      enumOfId(team.league.teamType, TEAM_TYPE),
                    )}
                  </td>
                )
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export interface TeamRowProps {
  team: LadderTeam;
  /**
   * Epoch millis "last played" is relative to; null hides the column
   * (legacy `data-ladder-last-played-show="false"`).
   */
  loadedAt: number | null;
  className?: string | undefined;
  /** Cells before the rank: the format, a match's cells. */
  leadingCells?: ReactNode;
  /** After the rating, e.g. a match's MMR change. */
  ratingSuffix?: ReactNode;
  /** Classes of the team (members) cell. */
  teamClassName?: string | undefined;
  /** From this breakpoint on, two members share a line (legacy `multiRow`). */
  membersBreakpoint?: "lg" | "xl" | undefined;
  /** Content before the misc cell's links. */
  miscPrefix?: ReactNode;
  /** The rank's top%; null hides it, undefined: of the global rank. */
  topPercentage?: number | null | undefined;
}

/** A row of legacy `TeamUtil.updateTeamsTable`. */
export function TeamRow({
  team,
  loadedAt,
  className,
  leadingCells,
  ratingSuffix,
  teamClassName,
  membersBreakpoint = "lg",
  miscPrefix,
  topPercentage,
}: TeamRowProps) {
  const cheater = isCheaterTeam(team);
  const region = team.region.toLowerCase();
  const winRate = teamWinRate(team);
  return (
    <tr
      data-team-id={team.id ?? undefined}
      className={classNames(cheater && "team-cheater", className) || undefined}
    >
      {leadingCells}
      <RankCell team={team} cheater={cheater} topPercentage={topPercentage} />
      <td className="rating">
        {ratingSuffix == null ? (
          team.rating
        ) : (
          <span className="text-nowrap">
            <span>{team.rating}</span>
            {ratingSuffix}
          </span>
        )}
      </td>
      <LeagueCell team={team} />
      <td>
        <img
          src={REGION_FLAG_URLS.get(region)}
          alt={region}
          title={region}
          className="table-image-long"
        />
      </td>
      <MembersCell
        team={team}
        className={teamClassName}
        breakpoint={membersBreakpoint}
      />
      <GamesCell team={team} />
      <td>{winRate === null ? null : Math.round(winRate)}</td>
      {loadedAt !== null && <LastPlayedCell team={team} loadedAt={loadedAt} />}
      <MiscCell team={team} prefix={miscPrefix} />
    </tr>
  );
}

interface TeamCellProps {
  team: LadderTeam;
}

// Legacy `TeamUtil.appendRankInfo` and `createDynamicRankTable`. Cheaters
// have no rank.
function RankCell({
  team,
  cheater,
  topPercentage: topPercentageOverride,
}: TeamCellProps & {
  cheater: boolean;
  topPercentage: number | null | undefined;
}) {
  const formats = useFormats();
  const { globalRank, globalTeamCount } = team;
  const ranked = !cheater && isDefinedRank(globalRank);
  const globalPercentage =
    ranked && globalTeamCount != null
      ? (globalRank / globalTeamCount) * 100
      : null;
  const percentage = cheater
    ? null
    : topPercentageOverride === undefined
      ? globalPercentage
      : topPercentageOverride;
  const topPercentage =
    percentage === null ? null : `(${formats.decimal.format(percentage)}%)`;
  return (
    <Popover
      content={
        cheater ? (
          <span>No rank info available</span>
        ) : (
          <Table
            headers={["Scope", "Rank", "Total", "Top%"]}
            responsive={false}
          >
            <RankRow
              scope="global"
              rank={team.globalRank}
              teamCount={team.globalTeamCount}
            />
            <RankRow
              scope="region"
              rank={team.regionRank}
              teamCount={team.regionTeamCount}
            />
            <RankRow
              scope="league"
              rank={team.leagueRank}
              teamCount={team.leagueTeamCount}
            />
          </Table>
        )
      }
    >
      {(triggerProps) => (
        <th {...triggerProps} scope="row" data-ctype="rank">
          <div className="text-nowrap">
            <span>{ranked ? formats.number.format(globalRank) : "-"}</span>{" "}
            <span className="text-secondary font-weight-lighter">
              {topPercentage}
            </span>
          </div>
        </th>
      )}
    </Popover>
  );
}

interface RankRowProps {
  scope: string;
  rank: number | null | undefined;
  teamCount: number | null | undefined;
}

// Legacy `TeamUtil.createRankRow`.
function RankRow({ scope, rank, teamCount }: RankRowProps) {
  const formats = useFormats();
  const count = teamCount == null ? null : formats.number.format(teamCount);
  const ranked = isDefinedRank(rank);
  return (
    <tr>
      <th scope="row">{scope}</th>
      <td>{ranked ? formats.number.format(rank) : "-"}</td>
      <td>{count}</td>
      <td>
        {ranked && teamCount != null
          ? formats.decimal.format((rank / teamCount) * 100)
          : "-"}
      </td>
    </tr>
  );
}

// Legacy `TeamUtil.appendLeagueDiv` and `createDynamicLeagueTable`: the
// league, and the leagues the global and region ranks would have.
function LeagueCell({ team }: TeamCellProps) {
  return (
    <Popover
      content={
        <Table headers={["Type", "League"]} responsive={false}>
          <LeagueRangeRow type="Top% Global" range={globalLeagueRange(team)} />
          <LeagueRangeRow type="Top% Region" range={regionLeagueRange(team)} />
        </Table>
      }
    >
      {(triggerProps) => (
        <td {...triggerProps} data-ctype="league">
          <LeagueIcons
            league={enumOfId(team.league.type, LEAGUE)}
            tierType={team.tierType}
          />
        </td>
      )}
    </Popover>
  );
}

function LeagueRangeRow({
  type,
  range,
}: {
  type: string;
  range: LeagueRange | undefined;
}) {
  return (
    <tr>
      <th scope="row">{type}</th>
      <td>
        {range !== undefined && (
          <LeagueIcons league={range.league} tierType={range.tierType} />
        )}
      </td>
    </tr>
  );
}

// Complete class names, by breakpoint: a scan of the sources finds them.
const MEMBER_CLASS_NAMES = {
  lg: {
    single: "team-member-info col-lg-12 col-md-12",
    multiple: "team-member-info col-lg-6 col-md-12",
  },
  xl: {
    single: "team-member-info col-xl-12 col-md-12",
    multiple: "team-member-info col-xl-6 col-md-12",
  },
} as const;

// Legacy `TeamUtil.createMembersCell`: one member per line on medium
// screens, two per line from the breakpoint on.
function MembersCell({
  team,
  className,
  breakpoint,
}: TeamCellProps & {
  className: string | undefined;
  breakpoint: "lg" | "xl";
}) {
  const members = team.members ?? [];
  const memberClassName =
    MEMBER_CLASS_NAMES[breakpoint][members.length > 1 ? "multiple" : "single"];
  return (
    <td className={classNames("complex cell-main team", className)}>
      <span className="row no-gutters">
        {members.map((member, index) => (
          <span
            key={member.character.id ?? `index-${String(index)}`}
            className={memberClassName}
          >
            <PlayerLink member={member} />
          </span>
        ))}
      </span>
    </td>
  );
}

// Legacy `TeamUtil.appendGamesInfo` and `createDynamicGamesTable`.
function GamesCell({ team }: TeamCellProps) {
  return (
    <Popover
      content={
        <Table headers={["Type", "Count"]} responsive={false}>
          <GamesRow type="wins" count={team.wins} />
          <GamesRow type="losses" count={team.losses} />
          <GamesRow type="ties" count={team.ties} />
        </Table>
      }
    >
      {(triggerProps) => (
        <td {...triggerProps} data-ctype="games">
          {team.wins + team.losses + team.ties}
        </td>
      )}
    </Popover>
  );
}

function GamesRow({ type, count }: { type: string; count: number }) {
  return (
    <tr>
      <th scope="row">{type}</th>
      <td>{count}</td>
    </tr>
  );
}

// Legacy `TeamUtil.createLastPlayedCell` and
// `createDynamicLastPlayedContent`.
function LastPlayedCell({
  team,
  loadedAt,
}: TeamCellProps & { loadedAt: number }) {
  const formats = useFormats();
  if (team.lastPlayed == null) return <td />;
  const lastPlayed = parseIsoDateTime(team.lastPlayed);
  const sinceLastPlayed = loadedAt - lastPlayed.getTime();
  const status = lastPlayedStatus(sinceLastPlayed);
  return (
    <Popover
      content={
        <span className="last-played-details">
          {formats.dateTime.format(lastPlayed)}
        </span>
      }
    >
      {(triggerProps) => (
        <td
          {...triggerProps}
          className={classNames(
            "last-played text-truncate",
            status === "online" && "text-success",
            status === "old" && "text-secondary",
          )}
          data-ctype="last-played"
        >
          {toLargestUnitString(Duration.fromMillis(sinceLastPlayed))}
        </td>
      )}
    </Popover>
  );
}

// Legacy `TeamUtil.createMiscCell`: the team MMR history link and the buffer
// toggle.
function MiscCell({ team, prefix }: TeamCellProps & { prefix: ReactNode }) {
  const { contextPath } = useRuntimeConfig();
  return (
    <td className="text-nowrap misc text-right">
      {prefix}
      <a
        role="button"
        aria-label="Team MMR history"
        className="table-image table-image-square background-cover mr-3 d-inline-block chart-line-img"
        href={teamHistoryHref(contextPath, team)}
        target="_blank"
        rel="noopener"
      />
      <TeamBufferToggle team={team} />
    </td>
  );
}
