import { useSyncExternalStore } from "react";
import { TeamMmrHistory, TeamMmrTeams } from "../../features/team-mmr";
import { useNavigate } from "../../ui/links";
import { NotFoundView } from "../../ui/NotFoundView";
import { useRuntimeConfig } from "../../ui/runtimeConfig";
import { TabNav, TabPanes, type TabNavItem } from "../../ui/Tabs";
import type { AppContext } from "../AppProviders";
import { tabSegment, TEAM_HISTORY_TABS } from "../routeData";
import { useSectionSearch, useSectionTab } from "../routeHooks";

const DEFAULT_TAB = "team-mmr-history";

const TABS: readonly { readonly id: string; readonly label: string }[] = [
  { id: "team-mmr-history", label: "History" },
  { id: "team-mmr-teams", label: "Teams" },
];

/**
 * Legacy `fragments/main-section :: team-mmr` (the team-history page): the
 * teams' MMR history and the teams, tabs linking `/team/history[/teams]`
 * with the shown teams. Teams that don't exist show the not-found view
 * (plan §11.4 D3).
 */
export function TeamHistorySection({ context }: { context: AppContext }) {
  const { contextPath } = useRuntimeConfig();
  const navigate = useNavigate();
  const { tab, shown } = useSectionTab("team-mmr");
  const search = useSectionSearch(shown);
  const activeId = tab ?? DEFAULT_TAB;
  const { teamMmr } = context;
  const isMissing = () =>
    shown && teamMmr.isMissing(new URLSearchParams(search));
  const missing = useSyncExternalStore(teamMmr.subscribe, isMissing, isMissing);
  if (missing) return <NotFoundView />;
  const items: TabNavItem[] = TABS.map(({ id, label }) => ({
    id,
    label,
    href:
      `${contextPath}/team/history` +
      tabSegment(TEAM_HISTORY_TABS, id, DEFAULT_TAB) +
      search,
  }));
  return (
    <div id="team-mmr-global" className="tab-pane show active">
      <header className="no-popup-hide">
        <h2>Team MMR history</h2>
        <nav aria-label="Team MMR history">
          <TabNav
            items={items}
            activeId={activeId}
            onSelect={(id) => {
              const target = items.find((item) => item.id === id)?.href;
              if (target !== undefined) navigate(target);
            }}
            navId="team-mmr-tabs"
            navClassName="nav-fill mb-3 justify-content-center"
          />
        </nav>
      </header>
      <TabPanes
        activeId={activeId}
        className="no-popup-hide"
        panes={[
          {
            id: "team-mmr-history",
            content: <TeamMmrHistory controller={context.teamMmr} />,
          },
          {
            id: "team-mmr-teams",
            content: <TeamMmrTeams controller={context.teamMmr} />,
          },
        ]}
      />
    </div>
  );
}
