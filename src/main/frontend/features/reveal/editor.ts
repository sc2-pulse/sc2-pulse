// The pro player form of the reveal view (legacy `#reveal-player-edit-form`):
// its fields as typed, filled from and converted to the API's pro player.

import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import type { LadderProPlayer } from "../../core/queries/characters";
import type { ProPlayer, ProPlayerForm } from "../../core/queries/reveal";
import {
  emptySelection,
  pickSelection,
  type FilteredOption,
  type FilteredSelection,
} from "./selection";

const COUNTRY_NAMES = new Intl.DisplayNames(["en-US"], { type: "region" });

/**
 * The countries a pro player may have (server `CountryAlpha2Validator`), in
 * code order like legacy; names in US English (legacy: Java's names).
 */
export const COUNTRY_OPTIONS: readonly FilteredOption<string>[] = Object.freeze(
  SERVER_CONSTANTS.countryCodes.map((code) => ({
    value: code,
    label: COUNTRY_NAMES.of(code) ?? code,
  })),
);

// The link types the form edits (server `PLAYER_EDIT_ALLOWED_SOCIAL_MEDIA`).
const EDITABLE_LINK_TYPES: ReadonlySet<string> = new Set(
  SERVER_CONSTANTS.proPlayerEditAllowedLinkTypes,
);

/** A link input; the key identifies it while links are added and removed. */
export interface LinkDraft {
  readonly key: number;
  readonly url: string;
}

/** The form's inputs (legacy `pro-player-*` fields, `link-url` inputs). */
export interface ProPlayerDraft {
  readonly id: string;
  readonly version: string;
  readonly nickname: string;
  readonly name: string;
  readonly birthday: string;
  readonly earnings: string;
  readonly country: FilteredSelection<string>;
  readonly links: readonly LinkDraft[];
  /** The key of the next added link. */
  readonly nextLinkKey: number;
}

/** Legacy `FormUtil.resetForm`: a new player. */
export const EMPTY_DRAFT: ProPlayerDraft = Object.freeze({
  id: "",
  version: "",
  nickname: "",
  name: "",
  birthday: "",
  earnings: "",
  country: emptySelection<string>(),
  links: [],
  nextLinkKey: 0,
});

function text(value: number | string | null | undefined): string {
  return value == null ? "" : String(value);
}

/** Legacy `RevealUtil.editProPlayer`: the player and its editable links. */
export function draftOf(player: LadderProPlayer): ProPlayerDraft {
  const proPlayer = player.proPlayer;
  const urls = (player.links ?? [])
    .filter((link) => EDITABLE_LINK_TYPES.has(link.type))
    .map((link) => link.url);
  return {
    id: text(proPlayer?.id),
    version: text(proPlayer?.version),
    nickname: text(proPlayer?.nickname),
    name: text(proPlayer?.name),
    birthday: text(proPlayer?.birthday),
    earnings: text(proPlayer?.earnings),
    country: pickSelection(COUNTRY_OPTIONS, proPlayer?.country ?? null, true),
    links: urls.map((url, key) => ({ key, url })),
    nextLinkKey: urls.length,
  };
}

export function withAddedLink(draft: ProPlayerDraft): ProPlayerDraft {
  return {
    ...draft,
    links: [...draft.links, { key: draft.nextLinkKey, url: "" }],
    nextLinkKey: draft.nextLinkKey + 1,
  };
}

export function withoutLink(
  draft: ProPlayerDraft,
  key: number,
): ProPlayerDraft {
  return { ...draft, links: draft.links.filter((link) => link.key !== key) };
}

export function withLinkUrl(
  draft: ProPlayerDraft,
  key: number,
  url: string,
): ProPlayerDraft {
  return {
    ...draft,
    links: draft.links.map((link) =>
      link.key === key ? { ...link, url } : link,
    ),
  };
}

// Legacy `FormUtil.formDataToObject(…, true)`: trimmed, empty is null.
function trimmedOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function numberOrNull(value: string): number | null {
  const trimmed = trimmedOrNull(value);
  return trimmed === null ? null : Number(trimmed);
}

/**
 * Legacy `RevealUtil.onSaveProPlayer`: the request of the form; the name's
 * whitespace runs become single spaces, empty links are left out.
 */
export function proPlayerFormOf(draft: ProPlayerDraft): ProPlayerForm {
  const id = numberOrNull(draft.id);
  const version = numberOrNull(draft.version);
  const name = trimmedOrNull(draft.name)?.replace(/\s\s+/g, " ") ?? null;
  const birthday = trimmedOrNull(draft.birthday);
  const earnings = numberOrNull(draft.earnings);
  const proPlayer: ProPlayer = {
    nickname: draft.nickname.trim(),
    ...(id === null ? {} : { id }),
    ...(version === null ? {} : { version }),
    ...(name === null ? {} : { name }),
    ...(birthday === null ? {} : { birthday }),
    ...(earnings === null ? {} : { earnings }),
    ...(draft.country.selected === null
      ? {}
      : { country: draft.country.selected }),
  };
  return {
    proPlayer,
    links: draft.links
      .map((link) => link.url.trim())
      .filter((url) => url !== ""),
  };
}

// An ISO date years earlier; Feb 29 becomes Feb 28 (Java `minusYears`).
function yearsBefore(isoDate: string, years: number): string {
  const year = Number(isoDate.slice(0, 4)) - years;
  const monthDay = isoDate.slice(5);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  return `${String(year).padStart(4, "0")}-${
    monthDay === "02-29" && !leap ? "02-28" : monthDay
  }`;
}

/**
 * Legacy `ProPlayer.minBirthday`/`maxBirthday`: the birthdays the form
 * offers, by the server's age range.
 */
export function birthdayRange(today: string): {
  readonly min: string;
  readonly max: string;
} {
  return {
    min: yearsBefore(today, SERVER_CONSTANTS.proPlayerBirthdayAgeYearsMax),
    max: yearsBefore(today, SERVER_CONSTANTS.proPlayerBirthdayAgeYearsMin),
  };
}
