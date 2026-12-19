/** Id of the app shell's React root (`templates/app.html`, plan §11.3). */
export const APP_ROOT_ID = "app-root";

/** The app shell's root; null on pages without the app (legacy pages). */
export function findAppRoot(): Element | null {
  return document.getElementById(APP_ROOT_ID);
}
