import { useNavigate } from "../../../ui/links";
import { Modal } from "../../../ui/Modal";
import { TabNav, TabPanes, type TabNavItem } from "../../../ui/Tabs";
import { GROUP_MODAL_ID, type GroupController } from "../controller";
import { GroupCharactersTab } from "./GroupCharactersTab";
import { GroupClanHistoryTab } from "./GroupClanHistoryTab";
import { GroupEntitiesTab } from "./GroupEntitiesTab";
import { GroupLinksTab } from "./GroupLinksTab";
import { GroupMatchesTab } from "./GroupMatchesTab";
import { GroupTeamsTab } from "./GroupTeamsTab";
import { GroupTitle } from "./GroupTitle";

/** The view's tabs, legacy pane ids (`#group-<tab>`) and labels. */
export const GROUP_TABS = [
  { id: "group-group", label: "Group" },
  { id: "group-teams", label: "Teams" },
  { id: "group-characters", label: "Characters" },
  { id: "group-matches", label: "Matches" },
  { id: "group-clan", label: "Clan" },
  { id: "group-links", label: "Links" },
] as const;

export const GROUP_DEFAULT_TAB = GROUP_TABS[0].id;

export interface GroupOverlayProps {
  controller: GroupController;
  /** The route's tab pane id; undefined: the default tab. */
  tab: string | undefined;
  /** A tab's route. */
  tabHref: (tab: string) => string;
  onClose: () => void;
  onBack: () => void;
}

/**
 * The group view in the embedded overlay look (legacy `no-popup` modal
 * `#group`): title and the tabs as routes.
 */
export function GroupOverlay({
  controller,
  tab,
  tabHref,
  onClose,
  onBack,
}: GroupOverlayProps) {
  const navigate = useNavigate();
  const items: TabNavItem[] = GROUP_TABS.map(({ id, label }) => ({
    id,
    label,
    href: tabHref(id),
  }));
  const activeId = tab ?? GROUP_DEFAULT_TAB;
  return (
    <Modal
      id={GROUP_MODAL_ID}
      titleId={`${GROUP_MODAL_ID}-title`}
      open
      embedded
      complex
      size="xl"
      onClose={onClose}
      onBack={onBack}
      title={<GroupTitle controller={controller} />}
    >
      <nav aria-label="Group">
        <TabNav
          items={items}
          activeId={activeId}
          onSelect={(id) => {
            navigate(tabHref(id));
          }}
          navId="group-tabs"
          navClassName="nav-fill mb-3 justify-content-center"
        />
      </nav>
      <TabPanes
        contentId="group-all"
        activeId={activeId}
        panes={[
          {
            id: "group-group",
            className: "character-group",
            content: <GroupEntitiesTab controller={controller} />,
          },
          {
            id: "group-teams",
            className: "group-teams",
            content: <GroupTeamsTab controller={controller} />,
          },
          {
            id: "group-characters",
            className: "group-characters",
            content: <GroupCharactersTab controller={controller} />,
          },
          {
            id: "group-matches",
            className: "group-matches",
            content: <GroupMatchesTab controller={controller} />,
          },
          {
            id: "group-clan",
            className: "group-clan",
            content: <GroupClanHistoryTab controller={controller} />,
          },
          {
            id: "group-links",
            className: "group-links",
            content: <GroupLinksTab controller={controller} />,
          },
        ]}
      />
    </Modal>
  );
}
