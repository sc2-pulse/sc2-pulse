// Icon font classes as complete static strings (plan §6.9: no class names
// built by concatenation).

import { RACE, SOCIAL_MEDIA } from "../core/domain/enums";
import type { Race, SocialMedia } from "../core/domain/enums";

export const RACE_ICON_CLASSES: ReadonlyMap<Race, string> = new Map<
  Race,
  string
>([
  [RACE.TERRAN, "icofont icofont-terran"],
  [RACE.PROTOSS, "icofont icofont-protoss"],
  [RACE.ZERG, "icofont icofont-zerg"],
  [RACE.RANDOM, "icofont icofont-random"],
]);

// Not every service has an icon in the icon font.
export const SOCIAL_MEDIA_ICON_CLASSES: ReadonlyMap<SocialMedia, string> =
  new Map<SocialMedia, string>([
    [SOCIAL_MEDIA.ALIGULAC, "icofont icofont-aligulac"],
    [SOCIAL_MEDIA.TWITCH, "icofont icofont-twitch"],
    [SOCIAL_MEDIA.LIQUIPEDIA, "icofont icofont-liquipedia"],
    [SOCIAL_MEDIA.TWITTER, "icofont icofont-twitter"],
    [SOCIAL_MEDIA.INSTAGRAM, "icofont icofont-instagram"],
    [SOCIAL_MEDIA.DISCORD, "icofont icofont-discord"],
    [SOCIAL_MEDIA.YOUTUBE, "icofont icofont-youtube"],
    [SOCIAL_MEDIA.UNKNOWN, "icofont icofont-unknown"],
    [SOCIAL_MEDIA.BATTLE_NET, "icofont icofont-battlenet"],
    [SOCIAL_MEDIA.REPLAY_STATS, "icofont icofont-replaystats"],
    [SOCIAL_MEDIA.BILIBILI, "icofont icofont-bilibili"],
  ]);
