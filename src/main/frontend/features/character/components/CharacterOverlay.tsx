import { useNavigate } from "../../../ui/links";
import { Modal } from "../../../ui/Modal";
import { TabNav, TabPanes, type TabNavItem } from "../../../ui/Tabs";
import { CHARACTER_MODAL_ID, type CharacterController } from "../controller";
import { CharacterFooter } from "./CharacterFooter";
import { CharacterLinksTab } from "./CharacterLinksTab";
import { CharacterMmrTab } from "./CharacterMmrTab";
import {
  CharacterLinkedTab,
  CharacterMatchesTab,
  CharacterTeamsTab,
} from "./CharacterPanes";
import { CharacterReports } from "./CharacterReports";
import { CharacterTitle } from "./CharacterTitle";

/** The view's tabs, legacy pane ids (`#player-stats-<tab>`) and labels. */
export const CHARACTER_TABS = [
  { id: "player-stats-mmr", label: "MMR" },
  { id: "player-stats-history", label: "Teams" },
  { id: "player-stats-characters", label: "Characters" },
  { id: "player-stats-matches", label: "Matches" },
  { id: "player-stats-player", label: "Links" },
] as const;

export const CHARACTER_DEFAULT_TAB = CHARACTER_TABS[0].id;

export interface CharacterOverlayProps {
  controller: CharacterController;
  /** The route's tab pane id; undefined: the default tab. */
  tab: string | undefined;
  /** A tab's route. */
  tabHref: (tab: string) => string;
  onClose: () => void;
  onBack: () => void;
  onReport: () => void;
  onReveal: () => void;
}

/**
 * The character view in the embedded overlay look (legacy `no-popup` modal
 * `#player-info`): title, reports, the tabs as routes, the footer.
 */
export function CharacterOverlay({
  controller,
  tab,
  tabHref,
  onClose,
  onBack,
  onReport,
  onReveal,
}: CharacterOverlayProps) {
  const navigate = useNavigate();
  const items: TabNavItem[] = CHARACTER_TABS.map(({ id, label }) => ({
    id,
    label,
    href: tabHref(id),
  }));
  return (
    <Modal
      id={CHARACTER_MODAL_ID}
      titleId={`${CHARACTER_MODAL_ID}-title`}
      open
      embedded
      complex
      size="xl"
      onClose={onClose}
      onBack={onBack}
      title={<CharacterTitle controller={controller} />}
      footer={
        <CharacterFooter
          controller={controller}
          onReport={onReport}
          onReveal={onReveal}
          onClose={onClose}
        />
      }
    >
      <CharacterReports controller={controller} />
      <nav aria-label="Character">
        <TabNav
          items={items}
          activeId={tab ?? CHARACTER_DEFAULT_TAB}
          onSelect={(id) => {
            navigate(tabHref(id));
          }}
          navId="player-stats-tabs"
          navClassName="nav-fill mb-3 justify-content-center"
        />
      </nav>
      <TabPanes
        contentId="player-stats-all"
        activeId={tab ?? CHARACTER_DEFAULT_TAB}
        panes={[
          {
            id: "player-stats-mmr",
            content: <CharacterMmrTab controller={controller} />,
          },
          {
            id: "player-stats-history",
            content: <CharacterTeamsTab controller={controller} />,
          },
          {
            id: "player-stats-characters",
            content: <CharacterLinkedTab controller={controller} />,
          },
          {
            id: "player-stats-player",
            content: <CharacterLinksTab controller={controller} />,
          },
          {
            id: "player-stats-matches",
            content: <CharacterMatchesTab controller={controller} />,
          },
        ]}
      />
    </Modal>
  );
}
