import { useState, useSyncExternalStore } from "react";
import { scrollIntoViewById } from "../../core/browser/legacyDom";
import {
  LADDER_PATH,
  LADDER_RESULTS_ID,
  LadderFilters,
  LadderTab,
  ladderFilterUrlParams,
  ladderUrlParams,
} from "../../features/ladder";
import {
  ActivityTab,
  LeagueTab,
  MatchUpTab,
  RaceTab,
  RegionTab,
  TierTab,
} from "../../features/stats";
import { classNames } from "../../ui/classNames";
import { Collapse, collapseTriggerProps } from "../../ui/Collapse";
import { useNavigate } from "../../ui/links";
import { useRuntimeConfig } from "../../ui/runtimeConfig";
import { TabNav, TabPanes, type TabNavItem } from "../../ui/Tabs";
import type { AppContext } from "../AppProviders";
import { useSectionTab } from "../routeHooks";

const FORM_ID = "form-ladder";
const FORM_TOGGLE_ID = "generator-collapse";

interface StatsTab {
  readonly id: string;
  readonly label: string;
  /** The tab's route; the ladder's carries its page, the others the filter. */
  readonly path: string;
}

const STATS_TABS: readonly StatsTab[] = [
  { id: "ladder-top", label: "Ladder", path: LADDER_PATH },
  { id: "stats-global", label: "Activity", path: "/ladder/activity" },
  { id: "stats-race", label: "Race", path: "/ladder/race" },
  { id: "stats-match-up", label: "Match-up", path: "/stats/match-up" },
  { id: "stats-league", label: "League", path: "/ladder/league" },
  { id: "stats-region", label: "Region", path: "/ladder/region" },
  { id: "stats-tier", label: "Tier", path: "/ladder/tier" },
];

/**
 * Legacy `#stats` section: the ladder form, and once a ladder is shown, the
 * ladder and the stats of its filter.
 */
export function StatsSection({ context }: { context: AppContext }) {
  const { ladder, stats } = context;
  const { contextPath } = useRuntimeConfig();
  const navigate = useNavigate();
  const { tab } = useSectionTab("stats");
  const shown = useSyncExternalStore(
    ladder.subscribe,
    ladder.getShown,
    ladder.getShown,
  );
  const [formOpen, setFormOpen] = useState(true);

  const items: TabNavItem[] = STATS_TABS.map(({ id, label, path }) => {
    let search = "";
    if (shown !== null)
      search = (
        path === LADDER_PATH
          ? ladderUrlParams(shown.params)
          : ladderFilterUrlParams(shown.params.filter)
      ).toString();
    return {
      id,
      label,
      href: contextPath + path + (search === "" ? "" : `?${search}`),
    };
  });
  const activeId = tab ?? "ladder-top";

  return (
    <>
      <header>
        <h2>
          <a
            {...collapseTriggerProps(FORM_ID, formOpen)}
            id={FORM_TOGGLE_ID}
            className={classNames("c-dropdown", !formOpen && "collapsed")}
            href={`#${FORM_ID}`}
            role="button"
            onClick={(event) => {
              event.preventDefault();
              // Legacy `data-scroll-to`: opening scrolls to the toggle.
              if (!formOpen) scrollIntoViewById(FORM_TOGGLE_ID);
              setFormOpen(!formOpen);
            }}
          >
            Filters
          </a>
        </h2>
        <Collapse open={formOpen} id={FORM_ID}>
          <LadderFilters controller={ladder} />
        </Collapse>
      </header>
      <div
        id={LADDER_RESULTS_ID}
        className={classNames(shown === null && "d-none")}
      >
        <nav aria-label="Statistics">
          <TabNav
            items={items}
            activeId={activeId}
            onSelect={(id) => {
              const target = items.find((item) => item.id === id)?.href;
              if (target !== undefined) navigate(target);
            }}
            navId="stats-tabs"
            navClassName="nav-fill mb-3 justify-content-center"
          />
        </nav>
        <TabPanes
          contentId="ladder-all"
          activeId={activeId}
          panes={[
            { id: "ladder-top", content: <LadderTab controller={ladder} /> },
            {
              id: "stats-global",
              className: "c-height-linked",
              eager: true,
              content: <ActivityTab controller={stats} />,
            },
            {
              id: "stats-race",
              className: "c-height-linked",
              eager: true,
              content: <RaceTab controller={stats} />,
            },
            {
              id: "stats-match-up",
              className: "c-height-linked",
              eager: true,
              content: <MatchUpTab controller={stats} />,
            },
            {
              id: "stats-league",
              className: "c-height-linked",
              eager: true,
              content: <LeagueTab controller={stats} />,
            },
            {
              id: "stats-region",
              className: "c-height-linked",
              eager: true,
              content: <RegionTab controller={stats} />,
            },
            { id: "stats-tier", content: <TierTab controller={stats} /> },
          ]}
        />
      </div>
    </>
  );
}
