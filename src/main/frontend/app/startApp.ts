import { findIslandRoots } from "../core/browser/islands";
import { readRuntimeConfig } from "../core/browser/runtimeConfig";
import { createBrowserSettingsStore } from "../core/settings/browserSettings";
import { mountIslands } from "./islands";

/** Mounts the React islands of the page; pages without islands do nothing. */
export function startApp(): void {
  const roots = findIslandRoots();
  if (roots.length === 0) return;
  mountIslands(roots, {
    config: readRuntimeConfig(),
    settings: createBrowserSettingsStore(),
  });
}
