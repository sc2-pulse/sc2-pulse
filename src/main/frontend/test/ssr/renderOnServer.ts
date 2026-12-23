import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";

// The app renders only in the browser, but components must stay renderable on
// a server, so that server-side rendering (SSR) can be added without a rewrite:
// - no browser API during render or at module top level, only in effects,
//   event handlers and hooks made for it (`useSetting`, `useIsClient`, …);
//   no `typeof window` guards;
// - settings through the hooks of `ui/settings`;
// - current time from `core/time`, no `Math.random()`; dates are formatted
//   with an explicit locale and time zone;
// - browser-only libraries (Chart.js, Floating UI, …) only in `ui/` wrappers;
// - generated DOM ids with `useId()`.
// Lint enforces most of this (eslint.config.mjs). These smoke tests render the
// views in the Vitest `node` environment, where window/document/navigator
// don't exist: rendering must not throw.
export function renderOnServer(element: ReactNode): string {
  if (typeof document !== "undefined") {
    throw new Error("SSR smoke tests must run in the node environment");
  }
  return renderToString(element);
}
