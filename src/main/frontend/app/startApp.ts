import { findAppRoot } from "../core/browser/appRoot";
import { markPageError } from "../core/browser/environment";
import { takeRouteData } from "../core/browser/routeData";
import { createAppContext } from "./appContext";
import { mountApp } from "./mountApp";
import { seedRouteData } from "./routeDataSeeds";

/**
 * Mounts the router into the `#app-root` of the app shell, the only page that
 * loads the app bundle.
 */
export function startApp(): void {
  const appRoot = findAppRoot();
  if (appRoot === null) return;
  // Like legacy `Session.onError`: a failed request marks the page.
  const context = createAppContext({ reportError: markPageError });
  const routeData = takeRouteData();
  if (routeData !== null) seedRouteData(context, routeData);
  mountApp(appRoot, context);
}
