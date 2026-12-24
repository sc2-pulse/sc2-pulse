import { useState } from "react";
import { hasRole } from "../../core/auth/auth";
import { scrollIntoViewById } from "../../core/browser/legacyDom";
import {
  defaultLadderSearch,
  FOLLOWING_LADDER_PATH,
  FollowingLadderFilters,
  FollowingLadderTable,
} from "../../features/ladder";
import {
  FollowingCharacters,
  PersonalAccount,
  PersonalCharacters,
  PersonalLogin,
} from "../../features/personal";
import { AllReports, ReportsTabAlert } from "../../features/reports";
import { SettingsTab } from "../../features/settings";
import { classNames } from "../../ui/classNames";
import { Collapse, collapseTriggerProps } from "../../ui/Collapse";
import { useFormats } from "../../ui/formats";
import { useNavigate } from "../../ui/links";
import { useMyAccountData } from "../../ui/myAccount";
import { useRuntimeConfig } from "../../ui/runtimeConfig";
import { TabNav, TabPanes, type TabNavItem, type TabPane } from "../../ui/Tabs";
import type { AppContext } from "../AppProviders";
import { loadedSeasons } from "../loadedSeasons";
import { useSectionSearch, useSectionTab } from "../routeHooks";
import { useRememberedHrefs } from "../sectionHrefs";

const FORM_ID = "form-following-ladder";
const FORM_TOGGLE_ID = "following-generator-collapse";

const LADDER_TAB = "personal-following";
const LOGIN_TAB = "personal-login";
const SETTINGS_TAB = "personal-settings";

interface PersonalTab {
  readonly id: string;
  readonly path: string;
  /** Moderators' tab. */
  readonly moderators?: boolean;
}

const SETTINGS: PersonalTab = { id: SETTINGS_TAB, path: "/personal/settings" };

// In tab order.
const PERSONAL_TABS: readonly PersonalTab[] = [
  { id: LADDER_TAB, path: FOLLOWING_LADDER_PATH },
  { id: "personal-following-characters", path: "/personal/following" },
  { id: "personal-characters", path: "/personal/characters" },
  // Moderators only for now (no data loads for others: the pane isn't
  // rendered). Make it public for everyone once reports are improved; the
  // report list API is already public.
  { id: "all-character-reports", path: "/personal/reports", moderators: true },
  { id: "personal-account", path: "/personal/account" },
  SETTINGS,
];

const ANONYMOUS_TABS: readonly PersonalTab[] = [
  { id: LOGIN_TAB, path: "/personal" },
  SETTINGS,
];

/**
 * The tab a route shows. Signed out, the account's routes show the login;
 * undefined for the signed-in bare route, which is replaced.
 */
function shownTab(
  routeTab: string | undefined,
  signedIn: boolean,
): string | undefined {
  if (!signedIn) return routeTab === SETTINGS_TAB ? SETTINGS_TAB : LOGIN_TAB;
  return PERSONAL_TABS.some(({ id }) => id === routeTab) ? routeTab : undefined;
}

/** The signed-in user's tabs or the login, and the settings. */
export function PersonalSection({ context }: { context: AppContext }) {
  const { contextPath, roles } = useRuntimeConfig();
  const navigate = useNavigate();
  const signedIn = useMyAccountData() !== null;
  const { tab: routeTab, shown } = useSectionTab("personal");
  const tab = shownTab(routeTab, signedIn);
  const ladderSearch = useSectionSearch(shown && tab === LADDER_TAB);
  const rememberedHref = useRememberedHrefs(shown ? tab : undefined);
  const tabHref = ({ id, path }: PersonalTab) => {
    const defaults =
      id === LADDER_TAB ? defaultLadderSearch(loadedSeasons(context)) : null;
    const query = defaults === null ? "" : `?${defaults.toString()}`;
    return rememberedHref(id, contextPath + path + query);
  };
  const moderator = hasRole(roles, "MODERATOR") || hasRole(roles, "ADMIN");
  const tabs = signedIn
    ? PERSONAL_TABS.filter(({ moderators }) => moderators !== true || moderator)
    : ANONYMOUS_TABS;
  const items: TabNavItem[] = tabs.map((item) => ({
    id: item.id,
    label: personalTabLabel(item.id),
    href: contextPath + item.path,
    // The ladder's has the current season.
    currentHref: () => tabHref(item),
  }));
  const activeId = tab ?? "personal-characters";
  const panes: TabPane[] = signedIn
    ? [
        { id: "personal-characters", content: <PersonalCharacters /> },
        {
          id: "personal-account",
          content: (
            <PersonalAccount
              runRequest={context.requestStatus.run}
              showError={context.requestStatus.showError}
            />
          ),
        },
        {
          id: LADDER_TAB,
          content: (
            <FollowingLadderPane context={context} search={ladderSearch} />
          ),
        },
        {
          id: "personal-following-characters",
          content: <FollowingCharacters />,
        },
      ]
    : [
        {
          id: LOGIN_TAB,
          content: <PersonalLogin oauthError={context.oauthError} />,
        },
      ];
  if (signedIn && moderator)
    panes.push({
      id: "all-character-reports",
      content: <ReportsPane context={context} />,
    });
  panes.push({ id: SETTINGS_TAB, content: <SettingsTab /> });

  return (
    <>
      <h2>Personal</h2>
      <nav aria-label="Personal">
        <TabNav
          items={items}
          activeId={activeId}
          onSelect={(id) => {
            const target = tabs.find((item) => item.id === id);
            if (target !== undefined)
              navigate(tabHref(target), { scroll: false });
          }}
          navId="personal-tabs"
          navClassName="nav-fill mb-3 justify-content-center"
        />
      </nav>
      <TabPanes activeId={activeId} panes={panes} />
    </>
  );
}

function personalTabLabel(id: string) {
  switch (id) {
    case LOGIN_TAB:
      return "Login";
    case SETTINGS_TAB:
      return "Settings";
    case LADDER_TAB:
      return "Ladder";
    case "personal-following-characters":
      return "Following";
    case "personal-characters":
      return "Characters";
    case "all-character-reports":
      return (
        <>
          <span className="tab-name">Reports</span>{" "}
          <span>
            <ReportsTabAlert />
          </span>
        </>
      );
    default:
      return "Account";
  }
}

function FollowingLadderPane({
  context,
  search,
}: {
  context: AppContext;
  search: string;
}) {
  const { followingMax } = useRuntimeConfig();
  const [formOpen, setFormOpen] = useState(true);
  return (
    <>
      <h3>
        <a
          {...collapseTriggerProps(FORM_ID, formOpen)}
          id={FORM_TOGGLE_ID}
          className={classNames("c-dropdown", !formOpen && "collapsed")}
          href={`#${FORM_ID}`}
          role="button"
          onClick={(event) => {
            event.preventDefault();
            // Opening scrolls to the toggle.
            if (!formOpen) scrollIntoViewById(FORM_TOGGLE_ID);
            setFormOpen(!formOpen);
          }}
        >
          Filters
        </a>
      </h3>
      <Collapse open={formOpen} id={FORM_ID}>
        <FollowingLadderFilters
          search={search}
          showError={context.requestStatus.showError}
        />
      </Collapse>
      <p>
        {/* One text node: split text nodes render a few pixels differently. */}
        {`This ladder consists of players you follow. You can follow a player by clicking the "Follow" button in the player info section(click on a player to get there, the button is located at the bottom of the section). When following a player, you will follow all their profiles in all regions. You can follow ${String(followingMax)} players max.`}
      </p>
      <FollowingLadderTable search={search} />
    </>
  );
}

function ReportsPane({ context }: { context: AppContext }) {
  const { characterReportInfo } = useRuntimeConfig();
  const formats = useFormats();
  return (
    <>
      <h3>Reports</h3>
      {characterReportInfo !== null && (
        <ul>
          <li>{`Votes required: ${String(characterReportInfo.requiredVotes)}`}</li>
          <li>
            {"Next update: "}
            <span>
              {formats.dateTime.format(
                Date.parse(characterReportInfo.nextUpdate),
              )}
            </span>
          </li>
          <li>{`Mods: ${characterReportInfo.modTags.join(", ")}`}</li>
        </ul>
      )}
      <AllReports runRequest={context.requestStatus.run} />
    </>
  );
}
