import { useMemo, useState } from "react";
import type { LoadingStatus } from "../../../core/domain/enums";
import { parseGroupParams } from "../../../core/domain/group";
import type { GroupEntities } from "../../../core/queries/group";
import { SYSTEM_CLOCK } from "../../../core/time/clock";
import { useNavigate } from "../../../ui/links";
import { Modal } from "../../../ui/Modal";
import { TabNav, TabPanes, type TabNavItem } from "../../../ui/Tabs";
import { useStoreState } from "../../../ui/useStoreState";
import type { GroupActions } from "../actions";
import { groupHeaderText } from "../model";
import { GroupCharactersTab } from "./GroupCharactersTab";
import { GroupClanHistoryTab } from "./GroupClanHistoryTab";
import { GroupEntitiesTab } from "./GroupEntitiesTab";
import { GroupLinksTab } from "./GroupLinksTab";
import { GroupMatchesTab } from "./GroupMatchesTab";
import { GroupTeamsTab } from "./GroupTeamsTab";
import type { GroupTabProps } from "./tabProps";

/** The view's overlay id (legacy modal `#group`). */
const GROUP_MODAL_ID = "group";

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
  /** The URL's search, the group's ids: other ones start the view over. */
  search: string;
  /** Undefined until they're loaded and after a failure. */
  entities: GroupEntities | undefined;
  /** The entities' request. */
  status: LoadingStatus;
  actions: GroupActions;
  /** The route's tab pane id; undefined: the default tab. */
  tab: string | undefined;
  /** A tab's route. */
  tabHref: (tab: string) => string;
  onClose: () => void;
  onBack: () => void;
}

/**
 * The group view in the embedded overlay look (legacy `no-popup` modal
 * `#group`): title and the tabs as routes. Another group starts empty; its tabs
 * show the group's request as theirs.
 */
export function GroupOverlay(props: GroupOverlayProps) {
  // Legacy kept the selected season for other groups.
  const [teamsSeason, setTeamsSeason] = useState<string | null>(null);
  const { reopened } = useStoreState(props.actions);
  return (
    <GroupView
      key={`${props.search}-${String(reopened)}`}
      {...props}
      teamsSeason={teamsSeason}
      onSelectTeamsSeason={setTeamsSeason}
    />
  );
}

interface GroupViewProps extends GroupOverlayProps {
  teamsSeason: string | null;
  onSelectTeamsSeason: (season: string) => void;
}

function GroupView({
  search,
  entities,
  status,
  tab,
  tabHref,
  onClose,
  onBack,
  teamsSeason,
  onSelectTeamsSeason,
}: GroupViewProps) {
  const navigate = useNavigate();
  const [openedAt] = useState(() => SYSTEM_CLOCK.now());
  const isLoaded = entities !== undefined;
  const ids = useMemo(
    () =>
      isLoaded ? parseGroupParams(new URLSearchParams(search)) : undefined,
    [isLoaded, search],
  );
  const tabProps: GroupTabProps = { ids, status, openedAt };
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
      title={isLoaded && groupHeaderText(entities)}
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
            content: <GroupEntitiesTab entities={entities} status={status} />,
          },
          {
            id: "group-teams",
            className: "group-teams",
            content: (
              <GroupTeamsTab
                {...tabProps}
                selectedSeason={teamsSeason}
                onSelectSeason={onSelectTeamsSeason}
              />
            ),
          },
          {
            id: "group-characters",
            className: "group-characters",
            content: <GroupCharactersTab {...tabProps} />,
          },
          {
            id: "group-matches",
            className: "group-matches",
            content: <GroupMatchesTab {...tabProps} />,
          },
          {
            id: "group-clan",
            className: "group-clan",
            content: <GroupClanHistoryTab {...tabProps} />,
          },
          {
            id: "group-links",
            className: "group-links",
            content: <GroupLinksTab {...tabProps} />,
          },
        ]}
      />
    </Modal>
  );
}
