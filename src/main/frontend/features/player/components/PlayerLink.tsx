import type { ReactNode } from "react";
import { CHEATER_FLAG, type CheaterFlag } from "../../../core/domain/enums";
import { convertFakeName, unmaskName } from "../../../core/domain/player";
import type { LadderTeamMember } from "../../../core/queries/characters";
import { MemberRaces } from "../../../ui/MemberRaces";
import { useCharacterOpener } from "../../../ui/characterOpener";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { isLegacyFollowedAccount } from "../../../legacy-bridge/legacyCharacter";

// Complete class names (plan §6.9).
const CHEATER_FLAG_CLASSES: ReadonlyMap<CheaterFlag, string> = new Map<
  CheaterFlag,
  string
>([
  [
    CHEATER_FLAG.CHEATER,
    "player-flag player-flag-class-cheater player-flag-cheater",
  ],
  [
    CHEATER_FLAG.SUSPICIOUS,
    "player-flag player-flag-class-cheater player-flag-suspicious",
  ],
]);

export interface PlayerLinkProps {
  member: LadderTeamMember;
  /** Adds `c-divider` to the name, for content after it. */
  nameDivider?: boolean;
  /** The race icons before the name (legacy `appendRaces`). */
  races?: boolean;
  /** Rendered after the name and flags, e.g. the BattleTag. */
  children?: ReactNode;
}

/**
 * Legacy `TeamUtil.createPlayerLink`: races, name and flags; opens the
 * character modal. Followed players are highlighted.
 */
export function PlayerLink({
  member,
  nameDivider = false,
  races = true,
  children,
}: PlayerLinkProps) {
  const { contextPath } = useRuntimeConfig();
  const openCharacter = useCharacterOpener();
  const characterId = member.character.id;
  const accountId = member.account.id;
  const followed = accountId != null && isLegacyFollowedAccount(accountId);
  const cheaterFlag =
    member.restrictions == null
      ? null
      : member.restrictions
        ? CHEATER_FLAG.CHEATER
        : CHEATER_FLAG.SUSPICIOUS;
  return (
    <a
      className={
        followed
          ? "player-link w-100 h-100 d-inline-block text-success"
          : "player-link w-100 h-100 d-inline-block"
      }
      href={
        characterId == null
          ? undefined
          : `${contextPath}/?type=character&id=${String(characterId)}&m=1`
      }
      data-character-id={characterId ?? undefined}
      onClick={(event) => {
        event.preventDefault();
        if (characterId != null) openCharacter(characterId);
      }}
    >
      <span className="player-link-container">
        {races && <MemberRaces raceGames={member.raceGames} />}
        <PlayerName member={member} divider={nameDivider} />
        {cheaterFlag !== null && (
          <span
            className={CHEATER_FLAG_CLASSES.get(cheaterFlag)}
            title={cheaterFlag.description}
          >
            {cheaterFlag.name.toUpperCase()}
          </span>
        )}
        {member.proNickname != null && member.proNickname !== "" && (
          <span
            className="player-flag player-flag-pro"
            title="This player has been identified by sc2revealed.com or pulse."
          >
            revealed
          </span>
        )}
        {children}
      </span>
    </a>
  );
}

interface PlayerNameProps {
  member: LadderTeamMember;
  divider: boolean;
}

// Legacy `TeamUtil.createNameElem`: the shown name and team, plus the in-game
// ones when they differ.
function PlayerName({ member, divider }: PlayerNameProps) {
  const unmasked = unmaskName(member);
  const masked =
    unmasked.maskedName.toLowerCase() !== unmasked.unmaskedName.toLowerCase() ||
    (unmasked.maskedTeam != null &&
      unmasked.maskedTeam !== "" &&
      unmasked.maskedTeam !== unmasked.unmaskedTeam);
  return (
    <span
      className={
        divider ? "player-name-container c-divider" : "player-name-container"
      }
    >
      {unmasked.unmaskedTeam != null && (
        <span className="player-team">{unmasked.unmaskedTeam}</span>
      )}
      <span className="player-name">
        {convertFakeName(member, unmasked.unmaskedName)}
      </span>
      {masked && (
        <span className="player-name-masked-container">
          {unmasked.maskedTeam != null && (
            <span className="player-team-masked">{unmasked.maskedTeam}</span>
          )}
          <span className="player-name-masked">
            {convertFakeName(member, unmasked.maskedName)}
          </span>
        </span>
      )}
    </span>
  );
}
