import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { IslandRoot } from "../core/browser/islands";
import { FeaturedStreams } from "../features/community";
import { AppProviders, type AppContext } from "./AppProviders";

// React islands of pages on the legacy layout (plan §7.1), by
// `data-react-root` name: the content pages' featured streams. App routes
// render the app shell instead (plan §11.3). REMOVE WHEN: Phase 8 (content
// pages leave the legacy layout).
export const ISLANDS: Readonly<
  Record<string, (context: AppContext, element?: Element) => ReactNode>
> = {
  "featured-streams": (_, element) => <FeaturedStreams container={element} />,
};

export function mountIslands(
  roots: readonly IslandRoot[],
  context: AppContext,
): void {
  for (const { name, element } of roots) {
    const island = Object.hasOwn(ISLANDS, name) ? ISLANDS[name] : undefined;
    if (island === undefined) throw new Error(`Unknown island: ${name}`);
    createRoot(element).render(
      <StrictMode>
        <AppProviders context={context}>
          {island(context, element)}
        </AppProviders>
      </StrictMode>,
    );
  }
}
