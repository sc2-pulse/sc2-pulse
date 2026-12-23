/** Id of the app shell's React root (`templates/app.html`). */
export const APP_ROOT_ID = "app-root";

/** The app shell's root; null on pages without the app. */
export function findAppRoot(): Element | null {
  return document.getElementById(APP_ROOT_ID);
}
