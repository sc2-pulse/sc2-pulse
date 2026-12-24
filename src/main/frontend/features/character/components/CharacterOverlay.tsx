import { useState } from "react";
import type { LoadingStatus } from "../../../core/domain/enums";
import type { LadderDistinctCharacter } from "../../../core/queries/characters";
import type { RunRequest } from "../../../core/services/requests";
import { SYSTEM_CLOCK } from "../../../core/time/clock";
import { useNavigate } from "../../../ui/links";
import { Modal } from "../../../ui/Modal";
import { TabNav, TabPanes, type TabNavItem } from "../../../ui/Tabs";
import { useStoreState } from "../../../ui/useStoreState";
import type { CharacterActions } from "../actions";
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
import type { CharacterTabProps } from "./tabProps";
import { useCharacterReports } from "./useCharacterReports";

/** The view's overlay id (legacy modal `#player-info`). */
const CHARACTER_MODAL_ID = "player-info";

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
  /** The URL's id: another one starts the view over. */
  characterId: string;
  /** Undefined until it's loaded and after a failure. */
  character: LadderDistinctCharacter | undefined;
  /** The character's request. */
  status: LoadingStatus;
  actions: CharacterActions;
  runRequest: RunRequest;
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
 * `#player-info`): title, reports, the tabs as routes, the footer. Another
 * character starts empty; its tabs show the character's request as theirs.
 */
export function CharacterOverlay(props: CharacterOverlayProps) {
  // Legacy kept the selected season for other characters.
  const [teamsSeason, setTeamsSeason] = useState<string | null>(null);
  const { reopened } = useStoreState(props.actions);
  return (
    <CharacterView
      key={`${props.characterId}-${String(reopened)}`}
      {...props}
      teamsSeason={teamsSeason}
      onSelectTeamsSeason={setTeamsSeason}
    />
  );
}

interface CharacterViewProps extends CharacterOverlayProps {
  teamsSeason: string | null;
  onSelectTeamsSeason: (season: string) => void;
}

function CharacterView({
  character,
  status,
  actions,
  runRequest,
  tab,
  tabHref,
  onClose,
  onBack,
  onReport,
  onReveal,
  teamsSeason,
  onSelectTeamsSeason,
}: CharacterViewProps) {
  const navigate = useNavigate();
  const [openedAt] = useState(() => SYSTEM_CLOCK.now());
  const [reportsExpanded, setReportsExpanded] = useState(false);
  const member = character?.members;
  const { reports, failed: reportsFailed } = useCharacterReports(
    member,
    openedAt,
  );
  const tabProps: CharacterTabProps = { member, status, openedAt };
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
      title={
        member !== undefined && (
          <CharacterTitle
            member={member}
            reports={reports}
            reportsFailed={reportsFailed}
            reportsExpanded={reportsExpanded}
            onToggleReports={() => {
              setReportsExpanded(!reportsExpanded);
            }}
          />
        )
      }
      footer={
        <CharacterFooter
          member={member}
          runRequest={runRequest}
          onReport={onReport}
          onReveal={onReveal}
          onClose={onClose}
        />
      }
    >
      <CharacterReports
        reports={reports}
        expanded={reportsExpanded}
        runRequest={runRequest}
      />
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
            content: <CharacterMmrTab {...tabProps} actions={actions} />,
          },
          {
            id: "player-stats-history",
            content: (
              <CharacterTeamsTab
                {...tabProps}
                selectedSeason={teamsSeason}
                onSelectSeason={onSelectTeamsSeason}
              />
            ),
          },
          {
            id: "player-stats-characters",
            content: <CharacterLinkedTab {...tabProps} />,
          },
          {
            id: "player-stats-player",
            content: <CharacterLinksTab {...tabProps} />,
          },
          {
            id: "player-stats-matches",
            content: <CharacterMatchesTab {...tabProps} />,
          },
        ]}
      />
    </Modal>
  );
}
