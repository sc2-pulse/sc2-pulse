import { characterHref } from "../../../core/domain/character";
import { useMemo, type ReactNode } from "react";
import { versusHref, type VersusParams } from "../../../core/domain/versus";
import type { LadderMatch } from "../../../core/queries/matches";
import { CHARACTER_MATCH_TYPE } from "../../../core/settings/keys";
import { parseIsoDateTime } from "../../../core/time/isoDate";
import { useCharacterOpener } from "../../../ui/characterOpener";
import { classNames } from "../../../ui/classNames";
import { useFormats } from "../../../ui/formats";
import { HintHeader } from "../../../ui/HintHeader";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useVersusOpener } from "../../../ui/versusOpener";
import { TeamRow } from "../../team";
import {
  decisionClassName,
  matchTypeText,
  matchViews,
  type IsMainParticipant,
  type MatchRow,
  type MatchView,
  type VersusLinks,
} from "../model";

export interface MatchTableProps {
  id: string;
  matches: readonly LadderMatch[];
  /** The view's own participants: bold, versus links lead from them. */
  isMainParticipant: IsMainParticipant;
  /** Teams as they were at the match, with MMR changes. */
  historical: boolean;
  /**
   * The versus view's versus: its first group's teams are the main teams,
   * versus links lead from the group. Otherwise from the main team.
   */
  versusFrom?: VersusParams | undefined;
}

// Legacy `fragments/table :: match` filled by `MatchUtil.updateMatchTable`.
export function MatchTable({
  id,
  matches,
  isMainParticipant,
  historical,
  versusFrom,
}: MatchTableProps) {
  // Legacy `VersusUtil.getVersusUrl("matches-type")` in every other view.
  const matchTypeValue = useSetting(CHARACTER_MATCH_TYPE);
  const views = useMemo(() => {
    const versusLinks: VersusLinks =
      versusFrom === undefined
        ? { kind: "main-team", matchTypeValue }
        : { kind: "group", from: versusFrom };
    return matchViews(matches, isMainParticipant, historical, versusLinks);
  }, [matches, isMainParticipant, historical, matchTypeValue, versusFrom]);
  return (
    <div className="table-responsive">
      <table id={id} className="table table-sm table-hover matches">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">~Len</th>
            <th scope="col">Type</th>
            <th scope="col">Map</th>
            <th scope="col">Decision</th>
            <HintHeader>Rank</HintHeader>
            <th scope="col">MMR</th>
            <th scope="col">League</th>
            <th scope="col">Region</th>
            <th scope="col">Team</th>
            <HintHeader>Games</HintHeader>
            <th scope="col">Win%</th>
            <th scope="col">Misc</th>
          </tr>
        </thead>
        <tbody>
          {views.flatMap((view) =>
            view.rows.map((row, index) => (
              <MatchRowView
                // Matches are unique by date, type, map and region.
                key={`${view.match.match.date}-${view.match.match.type}-${String(view.match.match.mapId)}-${view.match.match.region}-${String(index)}`}
                view={view}
                row={row}
                first={index === 0}
              />
            )),
          )}
        </tbody>
      </table>
    </div>
  );
}

interface MatchRowViewProps {
  view: MatchView;
  row: MatchRow;
  /** The match's cells span its rows from the first one. */
  first: boolean;
}

function MatchRowView({ view, row, first }: MatchRowViewProps) {
  const decisionClass = decisionClassName(row.decision);
  const leadingCells = (
    <>
      {first && <MatchCells view={view} />}
      <td
        className={classNames(
          "text-capitalize-first",
          row.main && "font-weight-bold",
          row.main && decisionClass,
        )}
      >
        {row.decision}
      </td>
    </>
  );
  const className = first ? "section-splitter" : undefined;
  if (row.kind === "unknown")
    return (
      <UnknownParticipantRow
        characterId={row.characterId}
        className={className}
        leadingCells={leadingCells}
        teamClassName={classNames(
          "text-left",
          decisionClass,
          row.main && "font-weight-bold",
        )}
      />
    );
  return (
    <TeamRow
      team={row.team}
      loadedAt={null}
      className={className}
      leadingCells={leadingCells}
      ratingSuffix={
        row.ratingChange == null || row.ratingChange === 0 ? null : (
          <RatingChange change={row.ratingChange} />
        )
      }
      teamClassName={classNames(decisionClass, row.main && "font-weight-bold")}
      membersBreakpoint="xl"
      miscPrefix={
        <>
          {row.vod !== null && <VodLink vod={row.vod} />}
          {row.main ? (
            // Keeps the columns aligned with the other rows' links (sc2.css
            // pads `.link-placeholder` like `.table a`).
            <span
              className="font-weight-bold d-inline-block mr-3 link-versus link-placeholder invisible"
              aria-hidden="true"
            >
              VS
            </span>
          ) : (
            row.versus !== null && <VersusLink versus={row.versus} />
          )}
        </>
      }
    />
  );
}

/** Date, length, type and map, spanning the match's rows. */
function MatchCells({ view }: { view: MatchView }) {
  const formats = useFormats();
  const rowSpan = view.rows.length;
  return (
    <>
      <td rowSpan={rowSpan}>
        {formats.dateTime.format(parseIsoDateTime(view.match.match.date))}
      </td>
      <td rowSpan={rowSpan}>{view.length}</td>
      <td rowSpan={rowSpan}>{matchTypeText(view.match)}</td>
      <td rowSpan={rowSpan}>{view.match.map.name}</td>
    </>
  );
}

// Legacy `MatchUtil.createMmrChangeElem`.
function RatingChange({ change }: { change: number }) {
  const formats = useFormats();
  return (
    <span
      className={classNames(
        change > 0 ? "text-success" : "text-danger",
        "rating-change",
      )}
    >
      {formats.numberDiff.format(change)}
    </span>
  );
}

// Legacy `MatchUtil.prependTwitchVodLink`.
function VodLink({
  vod,
}: {
  vod: { readonly url: string; readonly subOnly: boolean };
}) {
  const title = vod.subOnly ? "Twitch VOD(sub only)" : "Twitch VOD";
  return (
    <a
      href={vod.url}
      target="_blank"
      rel="noopener"
      title={title}
      aria-label={title}
      className={classNames(
        "table-image table-image-square background-cover mr-3 d-inline-block",
        vod.subOnly ? "twitch-img-warning" : "twitch-img",
      )}
    />
  );
}

// Legacy `MatchUtil.appendVersusLink`: opens the versus view.
function VersusLink({ versus }: { versus: VersusParams }) {
  const { contextPath } = useRuntimeConfig();
  const openVersus = useVersusOpener();
  return (
    <a
      className="font-weight-bold d-inline-block mr-3 link-versus"
      href={versusHref(contextPath, versus)}
      rel="noopener"
      target="_blank"
      role="button"
      onClick={(event) => {
        // Legacy: every click opens the view in the page.
        event.preventDefault();
        openVersus(versus);
      }}
    >
      VS
    </a>
  );
}

interface UnknownParticipantRowProps {
  characterId: number;
  className: string | undefined;
  leadingCells: ReactNode;
  teamClassName: string;
}

// Legacy `MatchUtil.appendUnknownMatchParticipant`: a participant without a
// team, a link to its character.
function UnknownParticipantRow({
  characterId,
  className,
  leadingCells,
  teamClassName,
}: UnknownParticipantRowProps) {
  const { contextPath } = useRuntimeConfig();
  const openCharacter = useCharacterOpener();
  return (
    <tr className={className}>
      {leadingCells}
      <td />
      <td />
      <td />
      <td />
      <td className={teamClassName}>
        <span className="row no-gutters">
          <a
            data-character-id={characterId}
            href={characterHref(contextPath, characterId)}
            className="player-link col-md-12 col-lg-12"
            onClick={(event) => {
              event.preventDefault();
              openCharacter(characterId);
            }}
          >
            {characterId}
          </a>
        </span>
      </td>
      <td />
      <td />
      <td />
    </tr>
  );
}
