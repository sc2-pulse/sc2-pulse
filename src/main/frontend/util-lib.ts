// Entry of the public ESM util bundle `static/script/shared/sc2pulse-util.min.js`
// (plan §9.4), built by `npm run util-build`. External sites import it through
// `sc2pulse-util-loader.js`: export names and behavior are a public contract
// (test/legacy/utilLib.test.ts compares them with the legacy sources).

import { Sc2PulseApi } from "./core/api/sc2PulseApi";
import type { Sc2PulseApiOptions, UrlFetcher } from "./core/api/sc2PulseApi";
import { UrlRequestRateLimiter } from "./core/api/urlRateLimiter";
import { createIcoFontElement } from "./core/browser/legacyDom";
import * as enums from "./core/domain/enums";

export {
  AGE_DISTRIBUTION,
  AUDIT_LOG_ACTION,
  CHEATER_FLAG,
  CLAN_CURSOR,
  INTENSITY,
  LADDER_RACE_STATS_TYPE,
  LADDER_STATS_GLOBAL_VIEW_MODE,
  LEAGUE,
  LEAGUE_TIER,
  LOADING_STATUS,
  NAVIGATION_DIRECTION,
  PAGE_TYPE,
  PERIOD,
  RACE,
  REGION,
  SOCIAL_MEDIA,
  SORTING_ORDER,
  START_MODE,
  STATUS,
  TEAM_FORMAT,
  TEAM_FORMAT_TYPE,
  TEAM_HISTORY_HISTORY_COLUMN,
  TEAM_HISTORY_SOURCE,
  TEAM_HISTORY_STATIC_COLUMN,
  TEAM_HISTORY_SUMMARY_COLUMN,
  TEAM_TYPE,
  THEME,
  TIER_RANGE,
  VIEW,
  VIEW_DATA,
} from "./core/domain/enums";
export { Cursor } from "./core/domain/cursor";
export { SortParameter } from "./core/domain/sortParameter";
export {
  TeamLegacyId,
  TeamLegacyIdEntry,
  TeamLegacyUid,
} from "./core/domain/teamLegacyId";
export { EnumUtil } from "./util-lib/enumUtil";
export { Util } from "./util-lib/util";
export { UrlRequestRateLimiter as RequestRateLimiter };

/** Legacy shape: `createElement` instead of the icon data of core. */
export const CLAN_MEMBER_EVENT_TYPE = Object.freeze(
  Object.fromEntries(
    Object.entries(enums.CLAN_MEMBER_EVENT_TYPE).map(
      ([key, { name, description, icon, textClass, order }]) => [
        key,
        {
          name,
          description,
          createElement: () =>
            createIcoFontElement(icon, description, textClass),
          order,
        },
      ],
    ),
  ),
);

/** Legacy defaults: the public API and a rate limiter per instance. */
export class SC2PulseAPI extends Sc2PulseApi {
  constructor({
    requestRateLimiter = new UrlRequestRateLimiter(),
    ...options
  }: Omit<Sc2PulseApiOptions, "requestRateLimiter"> & {
    readonly requestRateLimiter?: UrlFetcher | undefined;
  } = {}) {
    super({ ...options, requestRateLimiter });
  }
}
