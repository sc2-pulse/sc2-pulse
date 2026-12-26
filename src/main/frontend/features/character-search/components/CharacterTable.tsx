import type { ReactNode } from "react";
import { SERVER_CONSTANTS } from "../../../core/config/serverConstants";
import { LEAGUE } from "../../../core/domain/enums";
import { enumOfId } from "../../../core/domain/enumUtil";
import { isFakeBattleTag } from "../../../core/domain/player";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import {
  PLAYER_SEARCH_STATS_GRAY_OUT_PREVIOUS,
  PLAYER_SEARCH_STATS_INCLUDE_PREVIOUS,
} from "../../../core/settings/keys";
import { LEAGUE_ICON_URLS } from "../../../ui/leagueIcons";
import { classNames } from "../../../ui/classNames";
import { REGION_FLAG_URLS } from "../../../ui/regionFlags";
import { rowKeys } from "../../../ui/rowKeys";
import { useSetting } from "../../../ui/settings";
import { PlayerLink } from "../../player";
import { orderSearchCharacters, shownSearchStats } from "../model";

const CURRENT_FORMAT = SERVER_CONSTANTS.characterCurrentStatsTeamFormatName;

export interface CharacterTableProps {
  id?: string;
  /** Extra table classes, e.g. "table-selectable-row". */
  className?: string;
  /** Extra `.table-responsive` container classes. */
  containerClassName?: string | undefined;
  /** A string is the caption's heading. */
  caption?: ReactNode;
  /**
   * Headers for the best stats of all formats ("Best All League", …); the rows
   * are the same.
   */
  allQueueHeaders?: boolean;
  characters: readonly LadderDistinctCharacter[];
  /** The row of this character is marked active (the character view's). */
  activeCharacterId?: number | undefined;
  /** For lists whose characters change all at once, see {@link rowKeys}. */
  reuseRows?: boolean;
}

export function CharacterTable({
  id,
  className,
  containerClassName,
  caption,
  allQueueHeaders = false,
  characters,
  activeCharacterId,
  reuseRows = false,
}: CharacterTableProps) {
  const keys = rowKeys(
    characters,
    ({ members }) => members.character.id,
    reuseRows,
  );
  const queue = allQueueHeaders ? "All" : "1v1";
  const includePrevious = useSetting(PLAYER_SEARCH_STATS_INCLUDE_PREVIOUS);
  const grayOutPrevious = useSetting(PLAYER_SEARCH_STATS_GRAY_OUT_PREVIOUS);
  return (
    <div className={classNames("table-responsive", containerClassName)}>
      <table
        id={id}
        className={classNames("table table-sm table-hover", className)}
      >
        {caption !== undefined && (
          <caption>
            {typeof caption === "string" ? <h3>{caption}</h3> : caption}
          </caption>
        )}
        <thead>
          <tr>
            <th scope="col">Region</th>
            <th scope="col">{`Best ${queue} League`}</th>
            <th scope="col">{`Best ${queue} MMR`}</th>
            <th scope="col">
              {allQueueHeaders ? "Total Games" : "Total 1v1 Games"}
            </th>
            <th scope="col">{`Last ${CURRENT_FORMAT} MMR`}</th>
            <th scope="col">{`Last ${CURRENT_FORMAT} Games`}</th>
            <th scope="col">Player</th>
          </tr>
        </thead>
        <tbody>
          {orderSearchCharacters(characters, includePrevious).map(
            (character) => (
              <CharacterRow
                key={keys.get(character)}
                character={character}
                active={
                  activeCharacterId !== undefined &&
                  character.members.character.id === activeCharacterId
                }
                includePrevious={includePrevious}
                grayOutPrevious={grayOutPrevious}
              />
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

interface CharacterRowProps {
  character: LadderDistinctCharacter;
  active: boolean;
  includePrevious: boolean;
  grayOutPrevious: boolean;
}

function CharacterRow({
  character,
  active,
  includePrevious,
  grayOutPrevious,
}: CharacterRowProps) {
  const { members } = character;
  const region = members.character.region.toLowerCase();
  const league =
    character.leagueMax == null ? null : enumOfId(character.leagueMax, LEAGUE);
  const { stats, current } = shownSearchStats(character, includePrevious);
  const statsClass = grayOutPrevious && !current ? "text-secondary" : undefined;
  const battleTag = members.account.battleTag;
  return (
    <tr className={active ? "active" : undefined}>
      <td>
        <img
          src={REGION_FLAG_URLS.get(region)}
          alt={region}
          title={region}
          className="table-image-long"
        />
      </td>
      <td>
        {league !== null && (
          <img
            src={LEAGUE_ICON_URLS.get(league)}
            alt={league.name}
            title={league.name}
            className="table-image table-image-square mr-1"
          />
        )}
      </td>
      <td>{character.ratingMax}</td>
      <td>{character.totalGamesPlayed}</td>
      <td className={statsClass}>{stats.rating}</td>
      <td className={statsClass}>{stats.gamesPlayed}</td>
      <td className="complex cell-main">
        <span className="row no-gutters">
          <span className="team-member-info col-lg-12 col-md-12">
            <PlayerLink member={members} nameDivider>
              <span
                className={
                  isFakeBattleTag(battleTag)
                    ? "c-divider battle-tag d-none"
                    : "c-divider battle-tag"
                }
              >
                {battleTag}
              </span>
            </PlayerLink>
          </span>
        </span>
      </td>
    </tr>
  );
}
