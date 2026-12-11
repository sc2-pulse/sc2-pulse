// Stream filters to request parameters and stream display rules, ported from
// legacy CommunityUtil.js.

import { SERVER_CONSTANTS } from "../../core/config/serverConstants";
import {
  REGION,
  SOCIAL_MEDIA,
  TEAM_FORMAT,
  TEAM_TYPE,
} from "../../core/domain/enums";
import type { Race, SocialMedia } from "../../core/domain/enums";
import { enumOfId, enumOfName } from "../../core/domain/enumUtil";
import type {
  LadderVideoStream,
  StreamParameters,
  StreamTeam,
} from "../../core/queries/streams";
import {
  streamTeamFormats,
  type StreamTeamFormatOption,
} from "../../core/settings/streamFilters";

/** Legacy refresh interval of both stream views. */
export const STREAM_REFRESH_MILLIS = 60_000;

/** Typed numbers are applied after this pause (legacy `INPUT_TIMEOUT`). */
export const STREAM_INPUT_DELAY_MILLIS = 1000;

export interface StreamFilterValues {
  /** The enabled services the server offers. */
  readonly services: readonly SocialMedia[];
  readonly races: readonly Race[];
  readonly identifiedOnly: boolean;
  /** Null: any language. */
  readonly languages: readonly string[] | null;
  readonly lax: boolean;
  /** Number input texts. */
  readonly ratingMin: string;
  readonly ratingMax: string;
  readonly teamFormat: StreamTeamFormatOption;
  /** Prefixed sort, e.g. "-rating". */
  readonly sort: string;
  /** Featured streams only; the text of the limit input. */
  readonly limitPlayer: string | null;
}

type SocialMediaName = keyof typeof SOCIAL_MEDIA;

// The request uses Java names, the `SOCIAL_MEDIA` keys.
const SOCIAL_MEDIA_NAMES: ReadonlyMap<SocialMedia, SocialMediaName> = new Map(
  (Object.keys(SOCIAL_MEDIA) as SocialMediaName[]).map((name) => [
    SOCIAL_MEDIA[name],
    name,
  ]),
);

/**
 * Legacy `FormUtil.getGreaterThenErrors` of the MMR inputs; empty inputs
 * aren't compared.
 */
export function ratingRangeError(
  ratingMin: string,
  ratingMax: string,
): string | null {
  if (ratingMin === "" || ratingMax === "") return null;
  return Number.parseFloat(ratingMax) >= Number(ratingMin)
    ? null
    : "MMR max must be greater than or equal to MMR min";
}

function optionalNumber(text: string): number | undefined {
  return text === "" ? undefined : Number(text);
}

/** Legacy `CommunityUtil.createStreamUrlParameters`. */
export function streamParameters(values: StreamFilterValues): StreamParameters {
  const ratingMin = optionalNumber(values.ratingMin);
  const ratingMax = optionalNumber(values.ratingMax);
  return {
    service: values.services.flatMap((service) => {
      const name = SOCIAL_MEDIA_NAMES.get(service);
      return name === undefined ? [] : [name];
    }),
    sort: values.sort,
    identifiedOnly: values.identifiedOnly,
    race: values.races.map((race) => race.fullName),
    ...(values.languages === null ? {} : { language: [...values.languages] }),
    teamFormat: streamTeamFormats(values.teamFormat).map(
      (format) => format.formatName,
    ),
    ...(ratingMin === undefined ? {} : { ratingMin }),
    ...(ratingMax === undefined ? {} : { ratingMax }),
    ...(values.limitPlayer === null
      ? {}
      : {
          // Legacy used 5 for an empty input.
          limitPlayer:
            optionalNumber(values.limitPlayer) ??
            SERVER_CONSTANTS.featuredStreamSkilledSlotCount,
        }),
    lax: values.lax,
  };
}

/** Featured streams show one stream per pro player, the first one. */
export function filterSecondaryPlayerStreams(
  streams: readonly LadderVideoStream[],
): LadderVideoStream[] {
  const playerIds = new Set<number>();
  return streams.filter((stream) => {
    const id = stream.proPlayer?.proPlayer?.id;
    if (id == null) return true;
    if (playerIds.has(id)) return false;
    playerIds.add(id);
    return true;
  });
}

/** Legacy `CharacterUtil.renderLadderProPlayer`, or the stream's user name. */
export function streamerName(stream: LadderVideoStream): string {
  const proPlayer = stream.proPlayer;
  if (proPlayer?.proPlayer == null) return stream.stream?.userName ?? "";
  const team = proPlayer.proTeam;
  return (
    (team != null ? `[${team.shortName ?? ""}]` : "") +
    proPlayer.proPlayer.nickname
  );
}

/** The team member that streams: the one with the pro player's nickname. */
export function streamingMember(
  stream: LadderVideoStream,
  team: StreamTeam,
): NonNullable<StreamTeam["members"]>[number] | undefined {
  const nickname = stream.proPlayer?.proPlayer?.nickname;
  return team.members?.find((member) => member.proNickname === nickname);
}

/**
 * Whether the team played recently enough to be the streamer's current
 * team; the server shows older (inferred) teams too, legacy grays them out.
 */
export function isCurrentStreamTeam(team: StreamTeam, now: number): boolean {
  return (
    team.lastPlayed != null &&
    now - Date.parse(team.lastPlayed) <=
      SERVER_CONSTANTS.currentFeaturedTeamMaxDurationOffsetMillis
  );
}

/** Legacy `TeamUtil.getTeamLegacyUid`. */
export function teamLegacyUid(team: StreamTeam): string {
  return [
    team.queueType,
    enumOfId(team.teamType ?? 0, TEAM_TYPE).code,
    enumOfName(team.region, REGION).code,
    team.legacyId,
  ].join("-");
}

/** Legacy `TeamUtil.getTeamMmrHistoryHref` of one team. */
export function teamHistoryHref(contextPath: string, team: StreamTeam): string {
  const params = new URLSearchParams([
    ["type", "team-mmr"],
    ["teamLegacyUid", teamLegacyUid(team)],
  ]);
  return `${contextPath}/team/history?${params.toString()}`;
}

/** e.g. "1V1" */
export function teamFormatName(team: StreamTeam): string {
  return team.queueType == null
    ? ""
    : enumOfId(team.queueType, TEAM_FORMAT).name;
}
