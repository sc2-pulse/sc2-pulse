// Page titles and descriptions (plan §11.2, §11.4): the server renders them
// into the app shell, the app keeps them up to date on client navigation.

import { SERVER_CONSTANTS } from "../config/serverConstants";

/** A page's title (without the site name) and description. */
export interface PageHead {
  readonly title: string;
  readonly description: string;
}

/** An app view's static texts (Java `AppView`): its pane id. */
export type AppViewId = keyof typeof SERVER_CONSTANTS.appViews;

/** The view's texts without data. */
export function viewHead(view: AppViewId): PageHead {
  return SERVER_CONSTANTS.appViews[view];
}

/** The `<title>` text: "Stats - SC2 Pulse". */
export function documentTitle(title: string): string {
  return `${title} - ${SERVER_CONSTANTS.siteName}`;
}
