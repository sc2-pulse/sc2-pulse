// Player name helpers ported from legacy Util.js.

import { SERVER_CONSTANTS } from "../config/serverConstants";

// Barcode names (lIlIlI) hide the player; show the BattleTag name instead.
export const BARCODE_REGEX = /^[lI]+$/;
const FAKE_BATTLE_TAG_PREFIX = SERVER_CONSTANTS.fakeName + "#";

/** Fake BattleTags are generated for accounts whose BattleTag is unknown. */
export function isFakeBattleTag(battleTag: string | null | undefined): boolean {
  return battleTag?.startsWith(FAKE_BATTLE_TAG_PREFIX) === true;
}

/** Without a BattleTag only pro nicknames unmask the name. */
export function needToUnmaskName(
  name: string,
  proNickname: string | null | undefined,
  battleTag: string | null | undefined,
): boolean {
  return (
    proNickname != null ||
    (battleTag != null &&
      BARCODE_REGEX.test(name) &&
      !isFakeBattleTag(battleTag))
  );
}

/** The member fields name unmasking needs. */
export interface UnmaskableMember {
  readonly character: { readonly name: string };
  readonly account: { readonly battleTag?: string | null };
  readonly clan?: { readonly tag: string } | null;
  readonly proNickname?: string | null;
  readonly proTeam?: string | null;
}

export interface UnmaskedName {
  readonly maskedName: string;
  readonly maskedTeam: string | null;
  readonly unmaskedName: string;
  readonly unmaskedTeam: string | null;
}

/**
 * In-game names and clan tags vs the names shown to users: pro nicknames and
 * teams first, then BattleTag names for barcodes.
 */
export function unmaskName(member: UnmaskableMember): UnmaskedName {
  const maskedName = removeDiscriminator(member.character.name);
  const maskedTeam = member.clan ? member.clan.tag : null;
  if (member.proNickname != null)
    return {
      maskedName,
      maskedTeam,
      unmaskedName: member.proNickname,
      // Empty pro teams fall back to the clan tag too.
      unmaskedTeam:
        member.proTeam != null && member.proTeam !== ""
          ? member.proTeam
          : maskedTeam,
    };

  const { battleTag } = member.account;
  return {
    maskedName,
    maskedTeam,
    unmaskedName:
      battleTag != null &&
      needToUnmaskName(maskedName, member.proNickname, battleTag)
        ? removeDiscriminator(battleTag)
        : maskedName,
    unmaskedTeam: maskedTeam,
  };
}

/**
 * Fake names are placeholders, the character id identifies the character
 * instead.
 */
export function convertFakeName(
  member: { readonly character: { readonly id?: number | null } },
  name: string,
): string | number {
  return name === SERVER_CONSTANTS.fakeName
    ? (member.character.id ?? name)
    : name;
}

/** Legacy rank semantics: 0, null and undefined mean "no rank". */
export function isUndefinedRank(rank: number | null | undefined): boolean {
  return !rank;
}

// "name#123" -> "name". Legacy semantics: no "#" gives an empty string.
function removeDiscriminator(name: string): string {
  return name.substring(0, name.indexOf("#"));
}
