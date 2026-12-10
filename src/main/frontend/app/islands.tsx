import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { IslandRoot } from "../core/browser/islands";
import { OnlineTab } from "../features/online";
import { SettingsTab } from "../features/settings";
import { AppProviders, type AppContext } from "./AppProviders";

// React islands inside the legacy page (plan §7.1), by `data-react-root` name.
// Tab visibility stays legacy (BS4 tabs) until the router takeover.
export const ISLANDS: Readonly<
  Record<string, (context: AppContext) => ReactNode>
> = {
  settings: () => <SettingsTab />,
  online: (context) => <OnlineTab controller={context.online} />,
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
        <AppProviders context={context}>{island(context)}</AppProviders>
      </StrictMode>,
    );
  }
}
