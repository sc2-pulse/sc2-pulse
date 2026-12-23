import { useState, type ReactNode } from "react";
import { scrollIntoViewById } from "../../core/browser/legacyDom";
import { LOADING_STATUS } from "../../core/domain/enums";
import type { LadderFilter } from "../../core/queries/stats";
import {
  LADDER_PATH,
  LADDER_RESULTS_ID,
  LadderFilters,
  LadderTab,
  ladderFilterOfUrl,
  ladderFilterUrlParams,
  ladderFirstPage,
  ladderPageQuery,
  ladderParamsOfUrl,
  ladderUrlParams,
} from "../../features/ladder";
import {
  ActivityTab,
  ladderStatsQuery,
  LeagueTab,
  MatchUpTab,
  RaceTab,
  RegionTab,
  TierTab,
} from "../../features/stats";
import { useApiClient } from "../../ui/api";
import { classNames } from "../../ui/classNames";
import { Collapse, collapseTriggerProps } from "../../ui/Collapse";
import { useNavigate } from "../../ui/links";
import { LoadingIndicator } from "../../ui/LoadingIndicator";
import { useRuntimeConfig } from "../../ui/runtimeConfig";
import { TabNav, TabPanes, type TabNavItem } from "../../ui/Tabs";
import { useSeasonsStatus } from "../../ui/useSeasonOptions";
import { useUrlForm } from "../../ui/useUrlForm";
import { useUrlQuery } from "../../ui/useUrlQuery";
import type { AppContext } from "../AppProviders";
import { isBareSearch } from "../canonicalSearch";
import { useSectionSearch, useSectionTab } from "../routeHooks";

const FORM_ID = "form-ladder";
const FORM_TOGGLE_ID = "generator-collapse";

const LADDER_TAB = "ladder-top";

interface StatsTab {
  readonly id: string;
  readonly label: string;
  /** The tab's route; the ladder's carries its page, the others the filter. */
  readonly path: string;
}

const STATS_TABS: readonly StatsTab[] = [
  { id: LADDER_TAB, label: "Ladder", path: LADDER_PATH },
  { id: "stats-global", label: "Activity", path: "/ladder/activity" },
  { id: "stats-race", label: "Race", path: "/ladder/race" },
  { id: "stats-match-up", label: "Match-up", path: "/stats/match-up" },
  { id: "stats-league", label: "League", path: "/ladder/league" },
  { id: "stats-region", label: "Region", path: "/ladder/region" },
  { id: "stats-tier", label: "Tier", path: "/ladder/tier" },
];

/** The parsed URL; null for a bare or an invalid one (the loader reports it). */
function parsed<T>(
  search: string,
  parse: (search: URLSearchParams) => T | null,
): T | null {
  try {
    return parse(new URLSearchParams(search));
  } catch {
    return null;
  }
}

/** The filter of the shown tab's URL; the home route has none. */
function urlFilter(
  tab: string | undefined,
  search: string,
): LadderFilter | null {
  if (tab === undefined) return null;
  return tab === LADDER_TAB
    ? (parsed(search, ladderParamsOfUrl)?.filter ?? null)
    : parsed(search, ladderFilterOfUrl);
}

/** The ladder's URL: the last shown page if it's one of the filter. */
function ladderSearchOf(
  filter: LadderFilter,
  lastSearch: string,
): URLSearchParams {
  const search = ladderFilterUrlParams(filter);
  const last = parsed(lastSearch, ladderParamsOfUrl);
  return last !== null &&
    ladderFilterUrlParams(last.filter).toString() === search.toString()
    ? ladderUrlParams(last)
    : search;
}

/**
 * Legacy `#stats` section: the ladder form, and the ladder and the stats of the
 * URL's filter. The routes' loaders request them; a submit only changes the
 * URL of the shown tab.
 */
export function StatsSection({ context }: { context: AppContext }) {
  const { contextPath } = useRuntimeConfig();
  const client = useApiClient();
  const navigate = useNavigate();
  const { tab, shown } = useSectionTab("stats");
  const search = useSectionSearch(shown);
  const ladderSearch = useSectionSearch(shown && tab === LADDER_TAB);
  const filter = urlFilter(tab, search);
  const { data: stats, status: queryStatus } = useUrlQuery(() =>
    filter === null ? null : ladderStatsQuery(client, filter),
  );
  const activeId = tab ?? LADDER_TAB;
  const activePath =
    STATS_TABS.find(({ id }) => id === activeId)?.path ?? LADDER_PATH;
  const form = useUrlForm(activePath);
  const [formOpen, setFormOpen] = useState(true);

  const items: TabNavItem[] = STATS_TABS.map(({ id, label, path }) => {
    if (filter === null) return { id, label, href: contextPath + path };
    const target =
      id === LADDER_TAB
        ? ladderSearchOf(filter, ladderSearch)
        : ladderFilterUrlParams(filter);
    return { id, label, href: `${contextPath}${path}?${target.toString()}` };
  });
  const submit = (submitted: LadderFilter) => {
    form.submit(
      ladderFilterUrlParams(submitted),
      ladderPageQuery(client, ladderFirstPage(submitted)),
      ladderStatsQuery(client, submitted),
    );
  };
  // Some stats failed: the others are shown.
  const status =
    queryStatus === LOADING_STATUS.COMPLETE && stats?.failure !== undefined
      ? LOADING_STATUS.ERROR
      : queryStatus;
  const statsContent = (content: ReactNode) => (
    <div className={classNames("container-loading", status.className)}>
      {stats === undefined && <LoadingIndicator status={status} />}
      {content}
    </div>
  );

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
          <LadderFilters
            filter={filter}
            onSubmit={submit}
            showError={context.requestStatus.showError}
          />
        </Collapse>
      </header>
      {tab !== undefined &&
        isBareSearch("ladder", new URLSearchParams(search)) && (
          <CurrentSeasonStatus />
        )}
      <div
        id={LADDER_RESULTS_ID}
        className={classNames(filter === null && "d-none")}
      >
        <nav aria-label="Statistics">
          <TabNav
            items={items}
            activeId={activeId}
            onSelect={(id) => {
              const target = items.find((item) => item.id === id)?.href;
              if (target !== undefined) navigate(target, { scroll: false });
            }}
            navId="stats-tabs"
            navClassName="nav-fill mb-3 justify-content-center"
          />
        </nav>
        <TabPanes
          contentId="ladder-all"
          activeId={activeId}
          panes={[
            { id: LADDER_TAB, content: <LadderTab search={ladderSearch} /> },
            {
              id: "stats-global",
              className: "c-height-linked",
              eager: true,
              content: statsContent(
                <ActivityTab stats={stats} status={status} />,
              ),
            },
            {
              id: "stats-race",
              className: "c-height-linked",
              eager: true,
              content: statsContent(<RaceTab stats={stats} status={status} />),
            },
            {
              id: "stats-match-up",
              className: "c-height-linked",
              eager: true,
              content: <MatchUpTab filter={filter} />,
            },
            {
              id: "stats-league",
              className: "c-height-linked",
              eager: true,
              content: statsContent(
                <LeagueTab stats={stats} status={status} />,
              ),
            },
            {
              id: "stats-region",
              className: "c-height-linked",
              eager: true,
              content: statsContent(
                <RegionTab stats={stats} status={status} />,
              ),
            },
            {
              id: "stats-tier",
              content: statsContent(<TierTab stats={stats} status={status} />),
            },
          ]}
        />
      </div>
    </>
  );
}

/** A bare route waits for the current season, whose ladder it opens. */
function CurrentSeasonStatus() {
  const status = useSeasonsStatus();
  return (
    <div className={classNames("container-loading", status.className)}>
      <LoadingIndicator status={status} />
    </div>
  );
}
