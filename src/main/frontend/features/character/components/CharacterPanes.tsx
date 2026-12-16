import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useReducer, useRef, useState } from "react";
import { LOADING_STATUS, type LoadingStatus } from "../../../core/domain/enums";
import {
  linkedCharactersQuery,
  type LadderDistinctCharacter,
  type LadderTeamMember,
} from "../../../core/queries/characters";
import {
  characterMatchesQuery,
  type LadderMatch,
  type MatchType,
} from "../../../core/queries/matches";
import { characterTeamsQuery } from "../../../core/queries/teams";
import {
  CHARACTER_MATCH_TYPE,
  CHARACTER_MATCHES_HISTORICAL_MMR,
} from "../../../core/settings/keys";
import { useApiClient } from "../../../ui/api";
import { LoadingIndicator } from "../../../ui/LoadingIndicator";
import { useRuntimeConfig } from "../../../ui/runtimeConfig";
import { useSetting } from "../../../ui/settings";
import { useInfiniteScroll } from "../../../ui/useInfiniteScroll";
import { useIsActiveTabPane } from "../../../ui/useIsActiveTabPane";
import { useSeasonOptions } from "../../../ui/useSeasonOptions";
import { CharacterTable } from "../../character-search";
import { MatchesSection } from "../../matches";
import { TeamTable } from "../../team";
import type { CharacterController } from "../controller";
import { perOpen, queryLoadingStatus } from "./queryStatus";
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

/** Pages of one open, character and type (`key`). */
interface MatchPages {
  readonly key: string;
  readonly matches: readonly LadderMatch[];
  /** The next page's cursor; null when there are no more pages. */
  readonly after: string | null;
  readonly status: LoadingStatus;
}

function firstPage(key: string): MatchPages {
  return { key, matches: [], after: null, status: LOADING_STATUS.NONE };
}

// Pages of a former key (in flight while the type changed) are dropped.
type MatchPagesAction =
  | { readonly type: "reset"; readonly key: string }
  | { readonly type: "loading"; readonly key: string }
  | {
      readonly type: "loaded";
      readonly key: string;
      readonly matches: readonly LadderMatch[];
      readonly after: string | null;
    }
  | { readonly type: "failed"; readonly key: string };

function matchPagesReducer(
  pages: MatchPages,
  action: MatchPagesAction,
): MatchPages {
  if (action.type === "reset") return firstPage(action.key);
  if (action.key !== pages.key) return pages;
  switch (action.type) {
    case "loading":
      return { ...pages, status: LOADING_STATUS.IN_PROGRESS };
    case "loaded":
      return {
        ...pages,
        matches: [...pages.matches, ...action.matches],
        after: action.after,
        status:
          action.after === null ? LOADING_STATUS.COMPLETE : LOADING_STATUS.NONE,
      };
    case "failed":
      return { ...pages, status: LOADING_STATUS.ERROR };
  }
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
  const [pages, dispatch] = useReducer(matchPagesReducer, key, firstPage);
  if (pages.key !== key) dispatch({ type: "reset", key });
  const canLoad =
    active &&
    characterId !== null &&
    pages.key === key &&
    pages.status === LOADING_STATUS.NONE;
  const loadNext = () => {
    if (!canLoad) return;
    dispatch({ type: "loading", key });
    queryClient
      .query({
        ...characterMatchesQuery(client, characterId, type, pages.after),
        staleTime: 0,
      })
      .then(
        (page) => {
          dispatch({
            type: "loaded",
            key,
            matches: page.result ?? [],
            after: page.navigation.after ?? null,
          });
        },
        () => {
          dispatch({ type: "failed", key });
        },
      );
  };
  const indicatorRef = useInfiniteScroll(loadNext, canLoad);
  return (
    <div ref={ref}>
      <MatchesSection
        suffix=""
        matches={pages.matches}
        isMainParticipant={(participant) =>
          (participant.kind === "member"
            ? participant.member.character.id
            : participant.characterId) === characterId
        }
        historicalSetting={CHARACTER_MATCHES_HISTORICAL_MMR}
        typeSetting={CHARACTER_MATCH_TYPE}
      />
      <div className={`container-loading ${pages.status.className}`}>
        <LoadingIndicator ref={indicatorRef} status={pages.status} />
      </div>
    </div>
  );
}
