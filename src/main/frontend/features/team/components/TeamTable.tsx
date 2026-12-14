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
import { Tooltip } from "../../../ui/Tooltip";
import { TeamBufferToggle } from "../../../ui/BufferToggle";
import { PlayerLink } from "../../character";
import { isCheaterTeam, lastPlayedStatus, teamWinRate } from "../model";

const HOVER_HINT = "Hover over this column values to get a more detailed view";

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
}: TeamTableProps) {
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
              miscPrefix={miscPrefix?.(team)}
              format={
                showFormat
                  ? {
                      newSection:
                        index > 0 &&
                        teams[index - 1]?.league.queueType !==
                          team.league.queueType,
                    }
                  : null
              }
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function HintHeader({ children }: { children: ReactNode }) {
  return (
    <Tooltip content={HOVER_HINT}>
      {(triggerProps) => (
        <th {...triggerProps} scope="col" className="hoverable">
          {/* The space after the info icon, like the legacy markup. */}{" "}
          <span>{children}</span>
        </th>
      )}
    </Tooltip>
  );
}

interface TeamRowProps {
  team: LadderTeam;
  loadedAt: number;
  /** The format cell; null without the format column. */
  format: { readonly newSection: boolean } | null;
  miscPrefix: ReactNode;
}

function TeamRow({ team, loadedAt, format, miscPrefix }: TeamRowProps) {
  const cheater = isCheaterTeam(team);
  const region = team.region.toLowerCase();
  const winRate = teamWinRate(team);
  return (
    <tr
      data-team-id={team.id ?? undefined}
      className={
        classNames(
          cheater && "team-cheater",
          format?.newSection === true && "section-splitter",
        ) || undefined
      }
    >
      {format !== null && (
        <td>
          {getTeamFormatAndTeamTypeString(
            enumOfId(team.league.queueType, TEAM_FORMAT),
            enumOfId(team.league.teamType, TEAM_TYPE),
          )}
        </td>
      )}
      <RankCell team={team} cheater={cheater} />
      <td className="rating">{team.rating}</td>
      <LeagueCell team={team} />
      <td>
        <img
          src={REGION_FLAG_URLS.get(region)}
          alt={region}
          title={region}
          className="table-image-long"
        />
      </td>
      <MembersCell team={team} />
      <GamesCell team={team} />
      <td>{winRate === null ? null : Math.round(winRate)}</td>
      <LastPlayedCell team={team} loadedAt={loadedAt} />
      <MiscCell team={team} prefix={miscPrefix} />
    </tr>
  );
}

interface TeamCellProps {
  team: LadderTeam;
}

// Legacy `TeamUtil.appendRankInfo` and `createDynamicRankTable`. Cheaters
// have no rank.
function RankCell({ team, cheater }: TeamCellProps & { cheater: boolean }) {
  const formats = useFormats();
  const { globalRank, globalTeamCount } = team;
  const ranked = !cheater && isDefinedRank(globalRank);
  const topPercentage =
    ranked && globalTeamCount != null
      ? `(${formats.decimal.format((globalRank / globalTeamCount) * 100)}%)`
      : null;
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

// Legacy `TeamUtil.createMembersCell`: one member per line on medium
// screens, two per line on large ones.
function MembersCell({ team }: TeamCellProps) {
  const members = team.members ?? [];
  const memberClassName =
    members.length > 1
      ? "team-member-info col-lg-6 col-md-12"
      : "team-member-info col-lg-12 col-md-12";
  return (
    <td className="complex cell-main team">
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
