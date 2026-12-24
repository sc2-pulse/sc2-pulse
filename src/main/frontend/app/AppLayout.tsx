import { useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { pushAdSlots } from "../core/browser/ads";
import { EntityBufferPanel } from "../features/buffer";
import { defaultOnlineSearch, OnlineTab } from "../features/online";
import { PersonalTabName } from "../features/personal";
import { ReportsTabAlert } from "../features/reports";
import { SettingsTab } from "../features/settings";
import { classNames } from "../ui/classNames";
import {
  ErrorBoundary,
  ErrorResetProvider,
  ErrorResetScope,
} from "../ui/ErrorBoundary";
import { AppLink, NavigatorProvider, type Navigate } from "../ui/links";
import { NotFoundView } from "../ui/NotFoundView";
import { useRuntimeConfig } from "../ui/runtimeConfig";
import { ServerSlot } from "../ui/ServerSlot";
import { TabNav, TabPanes, type TabNavItem } from "../ui/Tabs";
import type { AppContext } from "./AppProviders";
import {
  MAIN_SECTIONS,
  SECTION_DEFAULT_PATHS,
  type SectionId,
} from "./routeData";
import { AppDialogs } from "./AppDialogs";
import { AppOverlay } from "./AppOverlay";
import { FeaturedStreamsPanel } from "./FeaturedStreamsPanel";
import { useOverlayScroll } from "./overlayScroll";
import { usePageStyle } from "./pageStyle";
import { RequestStatusView } from "./RequestStatusView";
import { useDocumentHead } from "./routeHead";
import { useLoadedUrl, useRouteData, useSectionSearch } from "./routeHooks";
import { useRememberedHrefs } from "./sectionHrefs";
import { PersonalSection } from "./sections/PersonalSection";
import { SearchSection } from "./sections/SearchSection";
import { StatsSection } from "./sections/StatsSection";
import { TeamHistorySection } from "./sections/TeamHistorySection";

const SECTIONS: readonly SectionId[] = [...MAIN_SECTIONS, "team-mmr"];

/** The section shown when the app starts with an overlay route. */
const DEFAULT_SECTION: SectionId = "stats";

function mainTabLabel(id: SectionId): ReactNode {
  switch (id) {
    case "stats":
      return "Stats";
    case "online":
      return "Online";
    case "search-all":
      return "Search";
    case "personal":
      return (
        <>
          <span className="tab-name">
            <PersonalTabName />
          </span>{" "}
          <span>
            <ReportsTabAlert />
          </span>
        </>
      );
    case "settings":
      return "Settings";
    case "team-mmr":
      return null;
  }
}

/** Sections whose URLs have values of the moment: today's date, the season. */
const CURRENT_SECTIONS: ReadonlySet<SectionId> = new Set([
  "stats",
  "online",
  "personal",
]);

/** Where a main tab leads before its section was visited (router href). */
function sectionDefaultHref(id: SectionId): string {
  const path = SECTION_DEFAULT_PATHS[id];
  return id === "online" ? `${path}?${defaultOnlineSearch().toString()}` : path;
}

/** The section under an overlay: the last one shown. */
function useShownSection(section: SectionId | undefined): SectionId {
  const [shown, setShown] = useState<SectionId>(section ?? DEFAULT_SECTION);
  if (section !== undefined && section !== shown) setShown(section);
  return section ?? shown;
}

/** The online section at its last URL. */
function OnlineSection({ context }: { context: AppContext }) {
  const { section } = useRouteData();
  return (
    <OnlineTab
      search={useSectionSearch(section === "online")}
      showError={context.requestStatus.showError}
    />
  );
}

function sectionContent(id: SectionId, context: AppContext): ReactNode {
  switch (id) {
    case "stats":
      return <StatsSection context={context} />;
    case "online":
      return <OnlineSection context={context} />;
    case "search-all":
      return <SearchSection context={context} />;
    case "personal":
      return <PersonalSection context={context} />;
    case "settings":
      return <SettingsTab />;
    case "team-mmr":
      return <TeamHistorySection />;
  }
}

/**
 * Failed views retry once another URL is loaded: until then they may still get
 * the data they failed with.
 */
function ErrorResets({
  context,
  children,
}: {
  context: AppContext;
  children: ReactNode;
}) {
  return (
    <ErrorResetProvider resetKey={useLoadedUrl(context.requestStatus)}>
      {children}
    </ErrorResetProvider>
  );
}

export function AppLayout() {
  const router = useRouter();
  const context = router.options.context;
  const config = useRuntimeConfig();
  // notFound: no route has the path, the server's 404.
  const { section, overlay, tab, notFound = false } = useRouteData();
  const shownSection = useShownSection(section);
  usePageStyle();
  useDocumentHead(context);
  useOverlayScroll(overlay);
  // A main tab leads back to its section's last URL.
  const rememberedHref = useRememberedHrefs(section);
  const sectionHref = (id: SectionId) =>
    rememberedHref(id, config.contextPath + sectionDefaultHref(id));
  const navigate: Navigate = (target, options) => {
    if (options?.submitted === true) context.navigation.submit(target);
    else context.navigation.navigate(target, options?.replace, options?.scroll);
  };

  const mainTabs: TabNavItem[] = MAIN_SECTIONS.map((id) => {
    const href = sectionHref(id);
    return {
      id,
      label: mainTabLabel(id),
      // Crawlers get the bare route, not another URL every day or season.
      ...(CURRENT_SECTIONS.has(id)
        ? {
            href: href.split("?")[0] ?? href,
            currentHref: () => sectionHref(id),
          }
        : { href }),
    };
  });
  // An overlay and the not-found view hide `.no-popup-hide`, and no main tab is
  // active under an overlay; the section stays active underneath.
  const hidden = overlay !== undefined || notFound;
  const noPopupHide = (className?: string) =>
    classNames(className, "no-popup-hide", hidden && "d-none");
  const activeMainTab =
    overlay === undefined && section !== undefined && section !== "team-mmr"
      ? section
      : null;

  return (
    <NavigatorProvider navigate={navigate}>
      <ErrorResets context={context}>
        <div>
          <header>
            <nav aria-label="Main">
              <TabNav
                items={mainTabs}
                activeId={activeMainTab}
                onSelect={(id) => {
                  const target = MAIN_SECTIONS.find((item) => item === id);
                  if (target !== undefined)
                    navigate(sectionHref(target), { scroll: false });
                }}
                navId="main-tabs"
                navClassName="nav-fill nav-pills-main mb-3 justify-content-center"
              />
            </nav>
            <h1 className={noPopupHide("text-dark")}>
              <AppLink href={`${config.contextPath}/`}>
                <img
                  src={`${config.contextPath}/static/icon/misc/pulse.svg`}
                  className="mr-1"
                  alt="Pulse"
                />
                <span> SC2 Pulse</span>
              </AppLink>
            </h1>
            <ServerSlot id="slot-ad-mobile" hidden={hidden} />
            <ServerSlot id="slot-global-message" hidden={hidden} />
            <div className={noPopupHide("c-divider-hr")}></div>
            <ServerSlot id="slot-ad-small-header" onInserted={pushAdSlots} />
          </header>
          <main>
            <ErrorResetScope shown={!hidden}>
              <TabPanes
                panes={SECTIONS.map((id) => ({
                  id,
                  content: sectionContent(id, context),
                  // No main tab leads to it.
                  paneLabel: id === "team-mmr" ? "Team MMR history" : undefined,
                }))}
                activeId={shownSection}
                className={noPopupHide("tab-content-main")}
              />
            </ErrorResetScope>
            <div className={noPopupHide("c-divider-hr")}></div>
            {overlay !== undefined && (
              <ErrorBoundary>
                <AppOverlay context={context} overlay={overlay} tab={tab} />
              </ErrorBoundary>
            )}
            {notFound && <NotFoundView />}
          </main>
          <RequestStatusView
            status={context.requestStatus}
            dialogs={context.dialogs}
          />
          <AppDialogs context={context} />
          <section
            id="team-buffer"
            aria-label="Buffer"
            className="sticky-bottom border-top border-primary"
            data-view-name="team-buffer"
          >
            <ErrorBoundary>
              <EntityBufferPanel showError={context.requestStatus.showError} />
            </ErrorBoundary>
          </section>
        </div>
        <FeaturedStreamsPanel />
      </ErrorResets>
    </NavigatorProvider>
  );
}
