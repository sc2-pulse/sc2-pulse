import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import {
  linkedCharactersQuery,
  type LadderDistinctCharacter,
  type LadderTeamMember,
} from "../../../core/queries/characters";
import {
  groupMatchesQuery,
  type LadderMatch,
  type MatchType,
} from "../../../core/queries/matches";
import { groupIds } from "../../../core/domain/group";
import { characterTeamsQuery } from "../../../core/queries/teams";
import {
  CHARACTER_MATCH_TYPE,
  CHARACTER_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import { CharacterTable } from "../../character-search";
import { MatchesSection } from "../../matches";
import { TeamTable } from "../../team";
import type { CharacterController } from "../controller";
import { perOpen, queryLoadingStatus } from "../../../ui/queryStatus";
import { useCharacterState } from "./useCharacterState";

export interface CharacterPaneProps {
  controller: CharacterController;
}

/** The "Teams" tab pane `#player-stats-history`: the teams of a season. */
export function CharacterTeamsTab({ controller }: CharacterPaneProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useCharacterState(controller);
  const client = useApiClient();
  const seasons = useSeasonOptions();
  // Legacy kept the selected season for other characters.
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const season = selectedSeason ?? seasons[0]?.id ?? null;
  const characterId = shown?.character.members.character.id ?? null;
  const teams = useQuery({
    ...perOpen(
      characterTeamsQuery(client, characterId ?? 0, Number(season)),
      shown?.openId ?? 0,
    ),
    enabled: active && characterId !== null && season !== null,
  });
  return (
    <section ref={ref} id="character-teams-section">
      <h3>Teams</h3>
      <select
        id="teams-season-select"
        className="form-control mb-2 text-center"
        aria-label="Season"
        value={season ?? ""}
        onChange={(event) => {
          setSelectedSeason(event.target.value);
        }}
      >
        {seasons.map((option) => (
          <option key={option.id} value={option.id} label={option.name}>
            {option.name}
          </option>
        ))}
      </select>
      <TeamTable
        containerId="character-teams-table-container"
        id="character-teams-table"
        className="table-team teams table-selectable-row"
        teams={teams.data ?? []}
        loadedAt={teams.dataUpdatedAt}
        showFormat
      />
      <LoadingIndicator status={queryLoadingStatus(teams)} />
    </section>
  );
}

/**
 * The "Characters" tab pane `#player-stats-characters`: characters of the
 * pro player or account, the shown one marked.
 */
export function CharacterLinkedTab({ controller }: CharacterPaneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useCharacterState(controller);
  const member = shown?.character.members;
  return (
    <div ref={ref}>
      {member === undefined ? (
        <LinkedCharactersView
          characters={[]}
          activeCharacterId={undefined}
          status={LOADING_STATUS.NONE}
        />
      ) : (
        <LinkedCharacters member={member} enabled={active} />
      )}
    </div>
  );
}

interface LinkedCharactersProps {
  member: LadderTeamMember;
  enabled: boolean;
}

function LinkedCharacters({ member, enabled }: LinkedCharactersProps) {
  const client = useApiClient();
  const characters = useQuery({
    ...linkedCharactersQuery(client, member),
    // The view's reports load them with every open.
    staleTime: Infinity,
    enabled,
  });
  return (
    <LinkedCharactersView
      characters={characters.data ?? []}
      activeCharacterId={member.character.id ?? undefined}
      status={queryLoadingStatus(characters)}
    />
  );
}

interface LinkedCharactersViewProps {
  characters: readonly LadderDistinctCharacter[];
  activeCharacterId: number | undefined;
  status: LoadingStatus;
}

function LinkedCharactersView({
  characters,
  activeCharacterId,
  status,
}: LinkedCharactersViewProps) {
  const { contextPath } = useRuntimeConfig();
  return (
    <>
      <CharacterTable
        id="linked-characters-table"
        className="table-selectable-row"
        caption="Linked characters"
        characters={characters}
        activeCharacterId={activeCharacterId}
      />
      {/* One text node per legacy one: split nodes render differently. */}
      <p>
        {"Are some of your characters missing? "}
        <a href={`${contextPath}/data/battle-net`}>
          Import your BattleNet profile
        </a>
        {" to fix it."}
      </p>
      <LoadingIndicator status={status} />
    </>
  );
}

/**
 * The "Matches" tab pane `#player-stats-matches` (legacy
 * `CharacterUtil.updateNextMatches`): pages of the character's matches,
 * loaded while the loading indicator is near the viewport. Every open,
 * character and type starts over, like legacy; the controls stay.
 */
export function CharacterMatchesTab({ controller }: CharacterPaneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const { shown } = useCharacterState(controller);
  const setting = useSetting(CHARACTER_MATCH_TYPE);
  const type = setting === "all" ? null : (setting as MatchType);
  const characterId = shown?.character.members.character.id ?? null;
  const key = `${String(shown?.openId)}-${setting}`;
  const client = useApiClient();
  const queryClient = useQueryClient();
  const { items, status, observeIndicator } = useCursorPages<LadderMatch>({
    key,
    enabled: active && characterId !== null,
    loadPage: async (after) => {
      const page = await queryClient.query({
        ...groupMatchesQuery(
          client,
          groupIds({ characterId: characterId === null ? [] : [characterId] }),
          type,
          after,
        ),
        staleTime: 0,
      });
      return { items: page.result ?? [], after: page.navigation.after ?? null };
    },
  });
  return (
    <div ref={ref}>
      <MatchesSection
        suffix=""
        matches={items}
        isMainParticipant={(participant) =>
          (participant.kind === "member"
            ? participant.member.character.id
            : participant.characterId) === characterId
        }
        historicalSetting={CHARACTER_MATCHES_HISTORICAL_MMR}
        typeSetting={CHARACTER_MATCH_TYPE}
      />
      <div className={`container-loading ${status.className}`}>
        <LoadingIndicator ref={observeIndicator} status={status} />
      </div>
    </div>
  );
}
