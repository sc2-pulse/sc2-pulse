import { useState, type KeyboardEvent } from "react";
import type {
  BufferGroup,
  EntityBufferState,
} from "../../../core/buffer/entityBuffer";
import { copyTextToClipboard } from "../../../core/browser/clipboard";
import { groupHref } from "../../../core/domain/group";
import { teamsHistoryHref } from "../../../core/domain/teams";
import { versusHref } from "../../../core/domain/versus";
import { VERSUS_MATCH_TYPE } from "../../../core/settings/keys";
import { classNames } from "../../../ui/classNames";
import { Collapse } from "../../../ui/Collapse";
import {
  useEntityBuffer,
  useEntityBufferState,
} from "../../../ui/entityBuffer";
import { Dropdown, DropdownItem } from "../../../ui/Dropdown";
import { useGroupOpener } from "../../../ui/groupOpener";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useVersusOpener } from "../../../ui/versusOpener";
import { ClanTable } from "../../clan";
import { TeamTable } from "../../team";
import {
  bufferedTeams,
  bufferGroupIds,
  bufferVersusParams,
  characterIdsText,
  clanIdsText,
  teamLegacyUidsText,
  teamToolHref,
} from "../model";

const CHAT_MMR_COMMAND_ROOT = "https://sc2-pulse.github.io/chat-mmr/?";
const TEAM_STATS_VERIFICATION_ROOT =
  "https://sc2-pulse.github.io/team-stats-verification/?";
const COLLAPSE_ID = "team-buffer-top-container";

/**
 * Legacy `#team-buffer` (`BufferUtil`): the sticky bar of the entity buffer
 * with its links and actions, and the buffered teams and clans. Renders
 * nothing while the buffer is empty; its container hides then (`:empty`).
 */
export function EntityBufferPanel({
  showError,
}: {
  /** A failed copy (legacy error dialog). */
  showError: (error: unknown) => void;
}) {
  const state = useEntityBufferState();
  // Kept while the buffer is empty, like legacy's hidden bar.
  const [open, setOpen] = useState(false);
  if (state.teams.size === 0 && state.clans.size === 0) return null;
  return (
    <>
      <h2 className="mt-2 d-flex justify-content-end flex-wrap-reverse gap-1">
        <a
          id="team-buffer-collapse"
          className={classNames(
            "c-dropdown c-dropup flex-grow-1",
            !open && "collapsed",
          )}
          href={`#${COLLAPSE_ID}`}
          role="button"
          aria-expanded={open}
          aria-controls={COLLAPSE_ID}
          onClick={(event) => {
            event.preventDefault();
            setOpen(!open);
          }}
        >
          Buffer(<span id="team-buffer-count">{state.teams.size}</span> teams,{" "}
          <span id="team-buffer-clan-count">{state.clans.size}</span> clans)
          {/* The legacy markup's space before the ::after arrow. */}{" "}
        </a>
        <span className="d-flex gap-1">
          <ToolsDropdown state={state} />
          <CopyDropdown state={state} showError={showError} />
          <GroupLink state={state} />
          <VersusLink state={state} />
          <TeamMmrLink state={state} />
          <ClearButton />
        </span>
      </h2>
      <Collapse id={COLLAPSE_ID} open={open}>
        <BufferTables state={state} />
      </Collapse>
    </>
  );
}

interface StateProps {
  state: EntityBufferState;
}

function ToolsDropdown({ state }: StateProps) {
  const chatMmrCommand = teamToolHref(CHAT_MMR_COMMAND_ROOT, state);
  const teamStatsVerification = teamToolHref(
    TEAM_STATS_VERIFICATION_ROOT,
    state,
  );
  return (
    <Dropdown
      direction="up"
      align="end"
      toggleId="team-buffer-tools"
      toggle={(toggleProps) => (
        <span
          {...toggleProps}
          className="table-image-unicode text-decoration-none text-primary"
          role="button"
          tabIndex={0}
          title="Tools"
        >
          <span className="icofont-tools" />
          <span className="sr-only">Tools</span>
        </span>
      )}
    >
      <DropdownItem
        id="team-buffer-chat-mmr-command"
        className="action-team"
        href={chatMmrCommand ?? "#"}
        target="_blank"
        disabled={chatMmrCommand === null}
      >
        Chat MMR command
      </DropdownItem>
      <DropdownItem
        id="team-buffer-team-stats-verification"
        className="action-team"
        href={teamStatsVerification ?? "#"}
        target="_blank"
        disabled={teamStatsVerification === null}
      >
        Team stats verification
      </DropdownItem>
    </Dropdown>
  );
}

function copy(text: string, showError: (error: unknown) => void): void {
  copyTextToClipboard(text).catch(showError);
}

function CopyDropdown({
  state,
  showError,
}: StateProps & { showError: (error: unknown) => void }) {
  const noTeams = state.teams.size === 0;
  return (
    <Dropdown
      direction="up"
      align="end"
      toggleId="team-buffer-copy"
      toggle={(toggleProps) => (
        <span
          {...toggleProps}
          className="table-image table-image-square vertical-align-initial background-cover clipboard-img d-inline-block dropdown-toggle dropdown-toggle-no-symbol"
          role="button"
          tabIndex={0}
          title="Copy to clipboard"
        >
          <span className="sr-only">Copy to clipboard</span>
        </span>
      )}
    >
      <DropdownItem
        id="team-buffer-copy-character-id"
        className="action-team"
        disabled={noTeams}
        onSelect={() => {
          copy(characterIdsText(state), showError);
        }}
      >
        characterId
      </DropdownItem>
      <DropdownItem
        id="team-buffer-copy-team-legacy-uid"
        className="action-team"
        disabled={noTeams}
        onSelect={() => {
          copy(teamLegacyUidsText(state), showError);
        }}
      >
        teamLegacyUid
      </DropdownItem>
      <DropdownItem
        id="team-buffer-copy-clan-id"
        onSelect={() => {
          copy(clanIdsText(state), showError);
        }}
      >
        clanId
      </DropdownItem>
    </Dropdown>
  );
}

function GroupLink({ state }: StateProps) {
  const { contextPath } = useRuntimeConfig();
  const openGroup = useGroupOpener();
  const ids = bufferGroupIds(state);
  if (ids === null) return null;
  return (
    <a
      id="team-buffer-group"
      href={groupHref(contextPath, ids)}
      rel="noopener"
      target="_blank"
      title="Group"
      className="table-image-unicode text-decoration-none text-primary"
      role="button"
      onClick={(event) => {
        // Legacy: every click opens the view in the page.
        event.preventDefault();
        openGroup(ids);
      }}
    >
      <span className="icofont-users" />
    </a>
  );
}

function VersusLink({ state }: StateProps) {
  const { contextPath } = useRuntimeConfig();
  const openVersus = useVersusOpener();
  const matchType = useSetting(VERSUS_MATCH_TYPE);
  const versus = bufferVersusParams(state, matchType);
  if (versus === null) return null;
  return (
    <a
      id="team-buffer-versus"
      href={versusHref(contextPath, versus)}
      rel="noopener"
      target="_blank"
      className="font-weight-bold d-inline-block"
      role="button"
      onClick={(event) => {
        // Legacy: every click opens the view in the page.
        event.preventDefault();
        openVersus(versus);
      }}
    >
      VS
    </a>
  );
}

function TeamMmrLink({ state }: StateProps) {
  const { contextPath } = useRuntimeConfig();
  if (state.teams.size === 0) return null;
  return (
    <a
      id="team-buffer-mmr"
      href={teamsHistoryHref(contextPath, bufferedTeams(state))}
      rel="noopener"
      target="_blank"
      className="table-image table-image-square background-cover chart-line-img d-inline-block"
      role="button"
    >
      <span className="sr-only">MMR</span>
    </a>
  );
}

function ClearButton() {
  const buffer = useEntityBuffer();
  const clear = () => {
    buffer.clear();
  };
  return (
    <span
      id="team-buffer-clear"
      className="table-image table-image-square background-cover cross-img d-inline-block"
      role="button"
      tabIndex={0}
      onClick={clear}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        clear();
      }}
    >
      <span className="sr-only">Clear</span>
    </span>
  );
}

interface GroupSelectProps {
  group: BufferGroup;
  onChange: (group: BufferGroup) => void;
}

// Legacy `BufferUtil.createGroupSelect`: the item's versus side.
function GroupSelect({ group, onChange }: GroupSelectProps) {
  return (
    <select
      className="form-control width-initial d-inline-block mr-3 buffer-group"
      aria-label="Versus group"
      value={group}
      onChange={(event) => {
        onChange(event.target.value === "2" ? 2 : 1);
      }}
    >
      <option value="1">G1</option>
      <option value="2">G2</option>
    </select>
  );
}

function BufferTables({ state }: StateProps) {
  const buffer = useEntityBuffer();
  const teams = bufferedTeams(state);
  const clans = Array.from(state.clans.values(), (entry) => entry.item);
  return (
    <>
      <TeamTable
        containerId="team-buffer-container"
        id="team-buffer-teams"
        className={teams.length === 0 ? "d-none" : undefined}
        teams={teams}
        loadedAt={state.changedAt}
        showFormat
        miscPrefix={(team) =>
          team.id != null && (
            <GroupSelect
              group={state.teams.get(team.id)?.group ?? 1}
              onChange={(group) => {
                if (team.id != null) buffer.setTeamGroup(team.id, group);
              }}
            />
          )
        }
      />
      <div data-view-name="clan-buffer">
        <ClanTable
          containerId="team-buffer-clan-container"
          id="team-buffer-clans"
          className={clans.length === 0 ? "d-none" : undefined}
          clans={clans}
          miscPrefix={(clan) =>
            clan.id != null && (
              <GroupSelect
                group={state.clans.get(clan.id)?.group ?? 1}
                onChange={(group) => {
                  if (clan.id != null) buffer.setClanGroup(clan.id, group);
                }}
              />
            )
          }
        />
      </div>
    </>
  );
}
