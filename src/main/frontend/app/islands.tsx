import { StrictMode, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { IslandRoot } from "../core/browser/islands";
import { EntityBufferPanel } from "../features/buffer";
import {
  CharacterFooter,
  CharacterLinkedTab,
  CharacterLinksTab,
  CharacterMatchesTab,
  CharacterMmrTab,
  CharacterReports,
  CharacterTeamsTab,
  CharacterTitle,
} from "../features/character";
import { CharacterSearchTab } from "../features/character-search";
import { ClanSearchTab } from "../features/clan";
import { FeaturedStreams, StreamSearchTab } from "../features/community";
import {
  GroupCharactersTab,
  GroupClanHistoryTab,
  GroupEntitiesTab,
  GroupLinksTab,
  GroupMatchesTab,
  GroupTeamsTab,
  GroupTitle,
} from "../features/group";
import {
  FollowingLadderFilters,
  FollowingLadderTable,
  LadderFilters,
  LadderTab,
} from "../features/ladder";
import { OnlineTab } from "../features/online";
import {
  FollowingCharacters,
  PersonalAccount,
  PersonalCharacters,
  PersonalLogin,
  PersonalTabName,
} from "../features/personal";
import { AllReports, ReportForm, ReportsTabAlert } from "../features/reports";
import { RevealView } from "../features/reveal";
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
import { TeamMmrHistory, TeamMmrTeams } from "../features/team-mmr";
import { VersusView } from "../features/versus";
import { VodSearchTab } from "../features/vod";
import { AppProviders, type AppContext } from "./AppProviders";

// React islands inside the legacy page (plan §7.1), by `data-react-root` name.
// Tab visibility stays legacy (BS4 tabs) until the router takeover.
export const ISLANDS: Readonly<
  Record<string, (context: AppContext, element?: Element) => ReactNode>
> = {
  settings: () => <SettingsTab />,
  online: (context) => <OnlineTab controller={context.online} />,
  "ladder-form": (context) => <LadderFilters controller={context.ladder} />,
  ladder: (context) => <LadderTab controller={context.ladder} />,
  "following-ladder-form": (context) => (
    <FollowingLadderFilters controller={context.followingLadder} />
  ),
  "following-ladder": (context) => (
    <FollowingLadderTable controller={context.followingLadder} />
  ),
  // The personal tab ("My"); its tabs stay legacy.
  "personal-tab-name": () => <PersonalTabName />,
  "personal-login": (context) => (
    <PersonalLogin controller={context.personal} />
  ),
  "personal-characters": () => <PersonalCharacters />,
  "following-characters": () => <FollowingCharacters />,
  "personal-account": (context) => (
    <PersonalAccount controller={context.personal} />
  ),
  // Moderators: the reports tab and its alert, next to the personal and
  // reports tab names.
  "all-character-reports": (context) => (
    <AllReports controller={context.reports} />
  ),
  "reports-tab-alert": (context) => (
    <ReportsTabAlert controller={context.reports} />
  ),
  // The report form inside the legacy modal `#report-character-modal`.
  "report-character-form": (context) => (
    <ReportForm controller={context.reports} />
  ),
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
  "vod-search": (context) => <VodSearchTab controller={context.vodSearch} />,
  "team-mmr-history": (context) => (
    <TeamMmrHistory controller={context.teamMmr} />
  ),
  "team-mmr-teams": (context) => <TeamMmrTeams controller={context.teamMmr} />,
  "stream-search": () => <StreamSearchTab />,
  "featured-streams": (_, element) => <FeaturedStreams container={element} />,
  "team-buffer": () => <EntityBufferPanel />,
  // The character view inside the legacy modal `#player-info`.
  "character-title": (context) => (
    <CharacterTitle controller={context.character} />
  ),
  "character-reports": (context) => (
    <CharacterReports controller={context.character} />
  ),
  "character-mmr": (context) => (
    <CharacterMmrTab controller={context.character} />
  ),
  "character-teams": (context) => (
    <CharacterTeamsTab controller={context.character} />
  ),
  "character-linked": (context) => (
    <CharacterLinkedTab controller={context.character} />
  ),
  "character-matches": (context) => (
    <CharacterMatchesTab controller={context.character} />
  ),
  "character-links": (context) => (
    <CharacterLinksTab controller={context.character} />
  ),
  "character-footer": (context) => (
    <CharacterFooter controller={context.character} />
  ),
  // The group view inside the legacy modal `#group`.
  "group-title": (context) => <GroupTitle controller={context.group} />,
  "group-group": (context) => <GroupEntitiesTab controller={context.group} />,
  "group-teams": (context) => <GroupTeamsTab controller={context.group} />,
  "group-characters": (context) => (
    <GroupCharactersTab controller={context.group} />
  ),
  "group-matches": (context) => <GroupMatchesTab controller={context.group} />,
  "group-clan": (context) => <GroupClanHistoryTab controller={context.group} />,
  "group-links": (context) => <GroupLinksTab controller={context.group} />,
  // The reveal view inside the legacy modal `#modal-reveal-player` (REVEALER).
  reveal: (context) => <RevealView controller={context.reveal} />,
  // The versus view inside the legacy modal `#versus-modal`.
  versus: (context) => <VersusView controller={context.versus} />,
};

export function mountIslands(
  roots: readonly IslandRoot[],
  context: AppContext,
): void {
  for (const { name, element } of roots) {
    const island = Object.hasOwn(ISLANDS, name) ? ISLANDS[name] : undefined;
    if (island === undefined) throw new Error(`Unknown island: ${name}`);
    const root = createRoot(element);
    // The first render commits before the page's load event, like the
    // server-rendered legacy markup: the browser scrolls to the URL's
    // fragment (legacy startup sets one) until then, on the final layout.
    // REMOVE WHEN: Phase 6 (router takeover): render asynchronously.
    flushSync(() => {
      root.render(
        <StrictMode>
          <AppProviders context={context}>
            {island(context, element)}
          </AppProviders>
        </StrictMode>,
      );
    });
  }
}
