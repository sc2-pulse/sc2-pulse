import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import type { LoadingStatus } from "../../../core/domain/enums";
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
import {
  FloatingLoadingIndicator,
  LoadingIndicator,
} from "../../../ui/LoadingIndicator";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useCursorPages } from "../../../ui/useCursorPages";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import { CharacterTable } from "../../character-search";
import { MatchesSection } from "../../matches";
import { TeamTable } from "../../team";
import {
  loadedData,
  loadedSince,
  queryReloadStatus,
} from "../../../ui/queryStatus";
import { useShownWhileLoading } from "../../../ui/useShownWhileLoading";
import type { CharacterTabProps } from "./tabProps";

export interface CharacterTeamsTabProps extends CharacterTabProps {
  /** The selected season's id; null: the current one. */
  selectedSeason: string | null;
  onSelectSeason: (season: string) => void;
}

/** The "Teams" tab pane `#player-stats-history`: the teams of a season. */
export function CharacterTeamsTab({
  member,
  status: characterStatus,
  openedAt,
  selectedSeason,
  onSelectSeason,
}: CharacterTeamsTabProps) {
  const ref = useRef<HTMLElement>(null);
  const active = useIsActiveTabPane(ref);
  const client = useApiClient();
  const seasons = useSeasonOptions();
  const season = selectedSeason ?? seasons[0]?.id ?? null;
  const characterId = member?.character.id ?? null;
  const query = useQuery({
    ...loadedSince(
      characterTeamsQuery(client, characterId ?? 0, Number(season)),
      openedAt,
    ),
    enabled: active && characterId !== null && season !== null,
  });
  const status =
    member === undefined ? characterStatus : queryReloadStatus(query);
  const { data: teams, dataUpdatedAt: loadedAt } = query;
  const loaded = useMemo(
    () => (teams === undefined ? null : { teams, loadedAt }),
    [teams, loadedAt],
  );
  const shown = useShownWhileLoading(loaded, status);
  return (
    <section ref={ref} id="character-teams-section">
      <h3>Teams</h3>
      <select
        id="teams-season-select"
        className="form-control mb-2 text-center"
        aria-label="Season"
        value={season ?? ""}
        onChange={(event) => {
          onSelectSeason(event.target.value);
        }}
      >
        {seasons.map((option) => (
          <option key={option.id} value={option.id} label={option.name}>
            {option.name}
          </option>
        ))}
      </select>
      <div className="position-relative">
        {shown !== null && <FloatingLoadingIndicator status={status} />}
        <TeamTable
          containerId="character-teams-table-container"
          id="character-teams-table"
          className="table-team teams table-selectable-row"
          teams={shown?.teams ?? []}
          loadedAt={shown?.loadedAt ?? 0}
          showFormat
        />
      </div>
      {shown === null && <LoadingIndicator status={status} />}
    </section>
  );
}

/**
 * The "Characters" tab pane `#player-stats-characters`: characters of the
 * pro player or account, the shown one marked.
 */
export function CharacterLinkedTab({
  member,
  status,
  openedAt,
}: CharacterTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  return (
    <div ref={ref} className="position-relative">
      {member === undefined ? (
        <LinkedCharactersView
          characters={undefined}
          activeCharacterId={undefined}
          status={status}
        />
      ) : (
        <LinkedCharacters
          member={member}
          openedAt={openedAt}
          enabled={active}
        />
      )}
    </div>
  );
}

interface LinkedCharactersProps {
  member: LadderTeamMember;
  openedAt: number;
  enabled: boolean;
}

function LinkedCharacters({
  member,
  openedAt,
  enabled,
}: LinkedCharactersProps) {
  const client = useApiClient();
  // The view's reports load them too.
  const characters = useQuery({
    ...loadedSince(linkedCharactersQuery(client, member), openedAt),
    enabled,
  });
  return (
    <LinkedCharactersView
      characters={loadedData(characters)}
      activeCharacterId={member.character.id ?? undefined}
      status={queryReloadStatus(characters)}
    />
  );
}

interface LinkedCharactersViewProps {
  /** Undefined until they're loaded. */
  characters: readonly LadderDistinctCharacter[] | undefined;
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
      {characters !== undefined && <FloatingLoadingIndicator status={status} />}
      <CharacterTable
        id="linked-characters-table"
        className="table-selectable-row"
        caption="Linked characters"
        characters={characters ?? []}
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
      {characters === undefined && <LoadingIndicator status={status} />}
    </>
  );
}

/**
 * The "Matches" tab pane `#player-stats-matches` (legacy
 * `CharacterUtil.updateNextMatches`): pages of the character's matches,
 * loaded while the loading indicator is near the viewport. Another type
 * replaces the shown matches once its first page is loaded.
 */
export function CharacterMatchesTab({
  member,
  status: characterStatus,
}: CharacterTabProps) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useIsActiveTabPane(ref);
  const setting = useSetting(CHARACTER_MATCH_TYPE);
  const type = setting === "all" ? null : (setting as MatchType);
  const characterId = member?.character.id ?? null;
  const client = useApiClient();
  const queryClient = useQueryClient();
  const {
    items,
    isReplacing,
    status: pagesStatus,
    observeIndicator,
  } = useCursorPages<LadderMatch>({
    key: String(characterId),
    filter: setting,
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
  const status = member === undefined ? characterStatus : pagesStatus;
  return (
    <div ref={ref}>
      <MatchesSection
        suffix=""
        matches={items}
        isReplacing={isReplacing}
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
