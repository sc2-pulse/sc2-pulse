// Stream filters (legacy `fragments/search :: stream-filters`): the stream
// search tab and the featured streams filters of the settings tab store the
// same filters under different key suffixes, with different defaults.

import { SERVER_CONSTANTS } from "../config/serverConstants";
import {
  RACE,
  SOCIAL_MEDIA,
  SORTING_ORDER,
  TEAM_FORMAT,
  TEAM_FORMAT_TYPE,
} from "../domain/enums";
import type { Race, SocialMedia, TeamFormat } from "../domain/enums";
import { enumOfName } from "../domain/enumUtil";
import { SortParameter } from "../domain/sortParameter";
import {
  BOOLEAN_CODEC,
  choiceCodec,
  defineSetting,
  STRING_CODEC,
} from "./setting";
import type { Setting } from "./setting";

export type StreamFiltersVariant = "search" | "featured";

const KEY_SUFFIXES: Readonly<Record<StreamFiltersVariant, string>> = {
  search: "",
  featured: "-featured",
};

/** Prefixed sort strings, e.g. "-rating" (legacy `SortParameter`). */
export const STREAM_SORT_OPTIONS = SERVER_CONSTANTS.streamSortings.map(
  (sorting) => ({
    label: sorting.name,
    value: new SortParameter(
      sorting.field,
      SORTING_ORDER.DESC,
    ).toPrefixedString(),
  }),
);

/** "all" or a legacy `TEAM_FORMAT_TYPE` name. */
export const STREAM_TEAM_FORMAT_OPTIONS = [
  { label: "All", value: "all" },
  { label: "1v1", value: "1V1" },
  { label: "Teams", value: "Team" },
] as const;
export type StreamTeamFormatOption =
  (typeof STREAM_TEAM_FORMAT_OPTIONS)[number]["value"];

/** Legacy `CommunityUtil.getStreamTeamFormats`. */
export function streamTeamFormats(
  option: StreamTeamFormatOption,
): readonly TeamFormat[] {
  return option === "all"
    ? Object.values(TEAM_FORMAT)
    : enumOfName(option, TEAM_FORMAT_TYPE).teamFormats;
}

/** A checkbox per enum value; keys and labels use the Java enum name. */
export interface EnumFilterSetting<V> {
  readonly value: V;
  readonly javaName: string;
  readonly setting: Setting<boolean>;
}

export interface StreamFilterSettings {
  /** Every service; the page shows those of the runtime config. */
  readonly services: ReadonlyMap<SocialMedia, EnumFilterSetting<SocialMedia>>;
  readonly races: readonly EnumFilterSetting<Race>[];
  readonly identifiedOnly: Setting<boolean>;
  readonly languagePreferred: Setting<boolean>;
  readonly lax: Setting<boolean>;
  /** Number input texts, stored as typed. */
  readonly ratingMin: Setting<string>;
  readonly ratingMax: Setting<string>;
  readonly teamFormat: Setting<StreamTeamFormatOption>;
  readonly sortBy: Setting<string>;
  /** Featured streams only: max streams per skill slot. */
  readonly limitPlayer: Setting<string> | undefined;
}

function createStreamFilterSettings(
  variant: StreamFiltersVariant,
): StreamFilterSettings {
  const suffix = KEY_SUFFIXES[variant];
  const featured = variant === "featured";
  const checkbox = (name: string, defaultValue: boolean) =>
    defineSetting(`stream-${name}${suffix}`, BOOLEAN_CODEC, defaultValue);
  const text = (name: string, defaultValue: string) =>
    defineSetting(`stream-${name}${suffix}`, STRING_CODEC, defaultValue);
  return Object.freeze({
    services: new Map(
      Object.entries(SOCIAL_MEDIA).map(
        ([javaName, value]) =>
          [
            value,
            { value, javaName, setting: checkbox(`service-${javaName}`, true) },
          ] as const,
      ),
    ),
    races: Object.entries(RACE).map(([javaName, value]) => ({
      value,
      javaName,
      setting: checkbox(`race-${javaName}`, true),
    })),
    identifiedOnly: checkbox("identified-only", featured),
    languagePreferred: checkbox("language-preferred", featured),
    lax: checkbox("lax", !featured),
    ratingMin: text("rating-min", ""),
    ratingMax: text("rating-max", ""),
    teamFormat: defineSetting(
      `stream-team-format${suffix}`,
      choiceCodec(STREAM_TEAM_FORMAT_OPTIONS.map((option) => option.value)),
      "all",
    ),
    sortBy: defineSetting(
      `stream-sort-by${suffix}`,
      choiceCodec(STREAM_SORT_OPTIONS.map((option) => option.value)),
      new SortParameter(
        featured ? "topPercentRegion" : "rating",
        SORTING_ORDER.DESC,
      ).toPrefixedString(),
    ),
    limitPlayer: featured
      ? text(
          "limit-player",
          String(SERVER_CONSTANTS.featuredStreamSkilledSlotCount),
        )
      : undefined,
  });
}

export const STREAM_FILTER_SETTINGS: Readonly<
  Record<StreamFiltersVariant, StreamFilterSettings>
> = Object.freeze({
  search: createStreamFilterSettings("search"),
  featured: createStreamFilterSettings("featured"),
});

/** Stream search card layout (legacy `stream-layout` select). */
export const STREAM_LAYOUT = defineSetting(
  "stream-layout",
  choiceCodec(["twitch", "compact"]),
  "twitch",
);
