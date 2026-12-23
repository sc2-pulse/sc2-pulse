import { CharacterSearchTab } from "../../features/character-search";
import { ClanSearchTab } from "../../features/clan";
import { StreamSearchTab } from "../../features/community";
import { TeamSearchTab } from "../../features/team";
import { VodSearchTab } from "../../features/vod";
import { useNavigate } from "../../ui/links";
import { useRuntimeConfig } from "../../ui/runtimeConfig";
import { TabNav, TabPanes, type TabNavItem } from "../../ui/Tabs";
import type { AppContext } from "../AppProviders";
import { useSectionSearch, useSectionTab } from "../routeHooks";
import { useCurrentHref, useRememberedHrefs } from "../sectionHrefs";

type SearchTab =
  "search" | "search-clan" | "search-team" | "search-stream" | "search-vod";

/** The tools' tab panes and routes, in tab order. */
const SEARCH_TABS: readonly {
  readonly id: SearchTab;
  readonly path: string;
  readonly label: string;
}[] = [
  { id: "search", path: "/search/players", label: "Player" },
  { id: "search-clan", path: "/search/clans", label: "Clan" },
  { id: "search-team", path: "/search/teams", label: "Team" },
  { id: "search-stream", path: "/search/streams", label: "Stream" },
  { id: "search-vod", path: "/search/vods", label: "VOD" },
];

function isSearchTab(tab: string | undefined): tab is SearchTab {
  return SEARCH_TABS.some(({ id }) => id === tab);
}

/** Legacy `fragments/search :: search`: the search tools. */
export function SearchSection({ context }: { context: AppContext }) {
  const { contextPath } = useRuntimeConfig();
  const navigate = useNavigate();
  const { tab: routeTab, shown } = useSectionTab("search-all");
  const tab = isSearchTab(routeTab) ? routeTab : undefined;
  const characterSearch = useSectionSearch(shown && tab === "search");
  // Every tool remembers its own search (legacy root panes).
  const tabHref = useRememberedHrefs(shown ? tab : undefined, useCurrentHref());
  const items: TabNavItem[] = SEARCH_TABS.map(({ id, path, label }) => ({
    id,
    label,
    href: tabHref(id, contextPath + path),
  }));
  const activeId = tab ?? "search";
  return (
    <>
      <TabNav
        items={items}
        activeId={activeId}
        onSelect={(id) => {
          const target = items.find((item) => item.id === id)?.href;
          if (target !== undefined) navigate(target);
        }}
        navId="search-tabs"
        navClassName="nav-fill nav-pills-main mb-3 justify-content-center"
      />
      <TabPanes
        activeId={activeId}
        panes={[
          {
            id: "search",
            content: (
              <CharacterSearchTab
                search={characterSearch}
                showError={context.requestStatus.showError}
              />
            ),
          },
          {
            id: "search-clan",
            content: <ClanSearchTab controller={context.clanSearch} />,
          },
          {
            id: "search-team",
            className: "container-loading loading-none",
            content: <TeamSearchTab controller={context.teamSearch} />,
          },
          { id: "search-stream", content: <StreamSearchTab /> },
          {
            id: "search-vod",
            content: <VodSearchTab controller={context.vodSearch} />,
          },
        ]}
      />
    </>
  );
}
