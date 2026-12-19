import { findAppRoot } from "../core/browser/appRoot";
import { markPageError } from "../core/browser/environment";
import { findIslandRoots } from "../core/browser/islands";
import { createAppContext } from "./appContext";
import { mountApp } from "./mountApp";
import { mountIslands } from "./islands";

/**
 * App routes (the shell's `#app-root`, plan §11.3) mount the router; pages on
 * the legacy layout mount their React islands; other pages do nothing.
 */
export function startApp(): void {
  // Like legacy `Session.onError`: a failed request marks the page.
  const appRoot = findAppRoot();
  if (appRoot !== null) {
    mountApp(appRoot, createAppContext({ reportError: markPageError }));
    return;
  }
  // The content pages' featured streams (`layout/base.html`); no legacy code
  // there calls React. REMOVE WHEN: Phase 8 (content pages leave the layout).
  const roots = findIslandRoots();
  if (roots.length === 0) return;
  mountIslands(roots, createAppContext({ reportError: markPageError }));
}
