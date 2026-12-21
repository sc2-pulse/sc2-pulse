// The online tab's title (plan §11.2), shared with the server's head tags
// (Java `AppHeadTexts.onlineTitle`, shared cases in
// `test/fixtures/head-texts.json`).

import { DateTime } from "luxon";
import type { SeasonStatePeriod } from "../../core/queries/seasonState";
import type { PageHead } from "../../core/domain/pageHead";
import { parseOnlineParams, type OnlineParams } from "./model";

const PERIOD_DURATIONS: Readonly<
  Record<
    SeasonStatePeriod,
    { readonly days?: number; readonly months?: number }
  >
> = {
  DAY: { days: 1 },
  WEEK: { days: 7 },
  MONTH: { months: 1 },
};

/**
 * Legacy `generateOnlineTitle` in UTC: "Online 2025-01-01T00:00:00.000Z -
 * 2025-01-02T00:00:00.000Z"; month ends clamp like Java's `minusMonths`.
 *
 * @param viewTitle the online tab's title
 */
export function onlineTitle(viewTitle: string, params: OnlineParams): string {
  const to = DateTime.fromMillis(params.to, { zone: "utc" });
  const from = to.minus(PERIOD_DURATIONS[params.period]);
  return (
    `${viewTitle} ${from.toJSDate().toISOString()} - ` +
    to.toJSDate().toISOString()
  );
}

/**
 * The online tab's head for its URL: the view's texts without a valid
 * period.
 *
 * @param view the tab's texts without data
 */
export function onlineHead(view: PageHead, search: URLSearchParams): PageHead {
  if (!search.has("to") && !search.has("period")) return view;
  try {
    return {
      title: onlineTitle(view.title, parseOnlineParams(search)),
      description: view.description,
    };
  } catch {
    return view;
  }
}
