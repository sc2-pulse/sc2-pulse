import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { IslandRoot } from "../core/browser/islands";
import { CharacterSearchTab } from "../features/character-search";
import { ClanSearchTab } from "../features/clan";
import { FeaturedStreams, StreamSearchTab } from "../features/community";
import { OnlineTab } from "../features/online";
import { SettingsTab } from "../features/settings";
import {
  ActivityTab,
  LeagueTab,
  MatchUpTab,
  RaceTab,
  RegionTab,
  TierTab,
} from "../features/stats";
import { TeamSearchTab } from "../features/team";
import { AppProviders, type AppContext } from "./AppProviders";

// React islands inside the legacy page (plan §7.1), by `data-react-root` name.
// Tab visibility stays legacy (BS4 tabs) until the router takeover.
export const ISLANDS: Readonly<
  Record<string, (context: AppContext, element?: Element) => ReactNode>
> = {
  settings: () => <SettingsTab />,
  online: (context) => <OnlineTab controller={context.online} />,
  "stats-global": (context) => <ActivityTab controller={context.stats} />,
  "stats-race": (context) => <RaceTab controller={context.stats} />,
  "stats-match-up": (context) => <MatchUpTab controller={context.stats} />,
  "stats-league": (context) => <LeagueTab controller={context.stats} />,
  "stats-region": (context) => <RegionTab controller={context.stats} />,
  "stats-tier": (context) => <TierTab controller={context.stats} />,
  "character-search": (context) => (
    <CharacterSearchTab controller={context.characterSearch} />
  ),
  "clan-search": (context) => <ClanSearchTab controller={context.clanSearch} />,
  "team-search": (context) => <TeamSearchTab controller={context.teamSearch} />,
  "stream-search": () => <StreamSearchTab />,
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
