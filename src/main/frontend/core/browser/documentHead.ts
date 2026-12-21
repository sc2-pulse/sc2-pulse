// The page's head and page views on client navigation (plan §11.4): the
// server renders the head tags of the loaded URL, the app keeps the title and
// description up to date and reports the pages it shows.

import { SERVER_CONSTANTS } from "../config/serverConstants";
import { documentTitle, type PageHead } from "../domain/pageHead";

/** Sets the `<title>` and the description (DOM properties, no markup). */
export function setDocumentHead(head: PageHead): void {
  document.title = documentTitle(head.title);
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", head.description);
}

/** A page shown by a client navigation. */
export interface PageShown {
  /** The page's URL. */
  readonly location: string;
  /** The previous page's URL. */
  readonly referrer: string;
  /** The `<title>` text. */
  readonly title: string;
}

/** The URL of the shown page. */
export function currentLocation(): string {
  return window.location.href;
}

/**
 * Reports a page shown by a client navigation once its title is final
 * (decision D1). Analytics in the page shell listen to it, the app has none.
 */
export function dispatchPageShown(page: PageShown): void {
  document.dispatchEvent(
    new CustomEvent<PageShown>(SERVER_CONSTANTS.pageShownEvent, {
      detail: page,
    }),
  );
}
