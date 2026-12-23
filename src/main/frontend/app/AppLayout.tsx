import { useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { pushAdSlots } from "../core/browser/ads";
import { EntityBufferPanel } from "../features/buffer";
import { OnlineTab } from "../features/online";
import { PersonalTabName } from "../features/personal";
import { ReportsTabAlert } from "../features/reports";
import { SettingsTab } from "../features/settings";
import { classNames } from "../ui/classNames";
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
import { useRouteData } from "./routeHooks";
import { useCurrentHref, useRememberedHrefs } from "./sectionHrefs";
import { PersonalSection } from "./sections/PersonalSection";
import { SearchSection } from "./sections/SearchSection";
import { StatsSection } from "./sections/StatsSection";
import { TeamHistorySection } from "./sections/TeamHistorySection";

const SECTIONS: readonly SectionId[] = [...MAIN_SECTIONS, "team-mmr"];

/** The section shown when the app starts with an overlay route. */
const DEFAULT_SECTION: SectionId = "stats";

function mainTabLabel(id: SectionId, context: AppContext): ReactNode {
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
            <ReportsTabAlert controller={context.reports} />
          </span>
        </>
      );
    case "settings":
      return "Settings";
    case "team-mmr":
      return null;
  }
}

/** The section under an overlay: the last one shown. */
function useShownSection(section: SectionId | undefined): SectionId {
  const [shown, setShown] = useState<SectionId>(section ?? DEFAULT_SECTION);
  if (section !== undefined && section !== shown) setShown(section);
  return section ?? shown;
}

function sectionContent(id: SectionId, context: AppContext): ReactNode {
  switch (id) {
    case "stats":
      return <StatsSection context={context} />;
    case "online":
      return <OnlineTab controller={context.online} />;
    case "search-all":
      return <SearchSection context={context} />;
    case "personal":
      return <PersonalSection context={context} />;
    case "settings":
      return <SettingsTab />;
    case "team-mmr":
      return <TeamHistorySection context={context} />;
  }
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
  const rememberedHref = useRememberedHrefs(section, useCurrentHref());
  const sectionHref = (id: SectionId) =>
    rememberedHref(id, config.contextPath + SECTION_DEFAULT_PATHS[id]);
  const navigate: Navigate = (target, options) => {
    if (options?.submitted === true) context.navigation.submit(target);
    else context.navigation.navigate(target, options?.replace, options?.scroll);
  };

  const mainTabs: TabNavItem[] = MAIN_SECTIONS.map((id) => ({
    id,
    label: mainTabLabel(id, context),
    href: sectionHref(id),
  }));
  // Legacy hid `.no-popup-hide` and deactivated the main tabs while an
  // embedded view was shown; the section stays active underneath.
  const hidden = overlay !== undefined || notFound;
  const noPopupHide = (className?: string) =>
    classNames(className, "no-popup-hide", hidden && "d-none");
  const activeMainTab =
    overlay === undefined && section !== undefined && section !== "team-mmr"
      ? section
      : null;

  return (
    <NavigatorProvider navigate={navigate}>
      <div>
        <header>
          <nav aria-label="Main">
            <TabNav
              items={mainTabs}
              activeId={activeMainTab}
              onSelect={(id) => {
                const target = mainTabs.find((item) => item.id === id)?.href;
                if (target !== undefined) navigate(target);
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
          <div className={noPopupHide("c-divider-hr")}></div>
          {overlay !== undefined && (
            <AppOverlay context={context} overlay={overlay} tab={tab} />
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
          <EntityBufferPanel showError={context.requestStatus.showError} />
        </section>
      </div>
      <FeaturedStreamsPanel />
    </NavigatorProvider>
  );
}
