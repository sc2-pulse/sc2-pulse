import { createStore } from "zustand/vanilla";
import type { ApiClient } from "../../core/api/client";
import { LOADING_STATUS, type LoadingStatus } from "../../core/domain/enums";
import {
  groupIds,
  groupQuery,
  isEmptyGroup,
  type GroupIds,
} from "../../core/domain/group";
import type {
  LadderProPlayer,
  LadderTeamMember,
} from "../../core/queries/characters";
import {
  editProPlayer,
  fetchProPlayers,
  fetchRevealers,
  fetchRevealLog,
  importProPlayer,
  setAccountProPlayer,
  type Account,
  type AuditLogEntry,
  type ProPlayer,
  type ProPlayerForm,
  type RevealLogCursor,
  type RevealLogFilter,
} from "../../core/queries/reveal";
import { unwrap } from "../../core/api/client";
import type { RunRequest } from "../../core/services/requests";
import type { ReadonlyStore } from "../../core/services/store";
import type { CursorPage } from "../../ui/useCursorPages";
import { draftOf, EMPTY_DRAFT, type ProPlayerDraft } from "./editor";
import {
  logEntityIds,
  NO_LOG_ENTITIES,
  parseLogEntry,
  proPlayerLabel,
  revealEntry,
  withLogEntities,
  withProPlayer,
  type LogEntities,
  type RevealLogEntry,
} from "./model";
import {
  emptySelection,
  moveSelection,
  pickSelection,
  searchSelection,
  type FilteredOption,
  type FilteredSelection,
} from "./selection";

/** The shown character's account, revealed as a pro player or not. */
export interface RevealCharacter {
  readonly characterId: number;
  readonly accountId: number;
  /** The account's pro player; null if it isn't revealed. */
  readonly proPlayerId: number | null;
}

/** Legacy `RevealUtil.blame`: who revealed the account, when. */
export interface RevealBlame {
  readonly author: string;
  readonly created: string;
}

export interface RevealEditorState {
  readonly open: boolean;
  /** The edit section's loading indicator. */
  readonly status: LoadingStatus;
  readonly draft: ProPlayerDraft;
}

export interface RevealState {
  /** Increments with every open; the view starts over, like legacy. */
  readonly openId: number;
  readonly character: RevealCharacter | null;
  /** Every pro player, empty until loaded. */
  readonly players: readonly ProPlayer[];
  readonly player: FilteredSelection<number>;
  readonly blame: RevealBlame | null;
  /** The log's revealer filter options, loaded once. */
  readonly revealers: readonly Account[];
  readonly logEntities: LogEntities;
  readonly editor: RevealEditorState;
}

/**
 * The reveal view (legacy `RevealUtil`) in the reveal dialog
 * `#modal-reveal-player`: reveals the shown character's account as a pro
 * player or unlinks it, imports and edits pro players, and shows the
 * revealer log.
 */
export interface RevealController extends ReadonlyStore<RevealState> {
  /** The modal opens (legacy `show.bs.modal`): starts over. */
  readonly open: () => void;
  readonly searchPlayer: (search: string) => void;
  readonly pickPlayer: (proPlayerId: number) => void;
  readonly movePlayer: (down: boolean) => void;
  /** Reveals or unlinks the account (legacy `onReveal`). */
  readonly submit: () => Promise<void>;
  /** Imports an Aligulac profile and picks the player. */
  readonly importProfile: (url: string) => Promise<void>;
  /** Legacy "Edit": the picked player's form, a new one if none is picked. */
  readonly editPlayer: () => Promise<void>;
  /** Legacy "New": an empty form. */
  readonly newPlayer: () => void;
  readonly toggleEditor: () => void;
  readonly updateDraft: (
    update: (draft: ProPlayerDraft) => ProPlayerDraft,
  ) => void;
  /** Saves the form's player and picks it. */
  readonly savePlayer: (form: ProPlayerForm) => Promise<void>;
  /** A page of the revealer log after the cursor, its entities loaded. */
  readonly loadLogPage: (
    filter: RevealLogFilter,
    after: string | null,
  ) => Promise<CursorPage<RevealLogEntry>>;
}

export interface RevealControllerOptions {
  readonly client: ApiClient;
  /** The shown character, null if none is shown. */
  readonly shownCharacter: () => LadderTeamMember | null;
  /** After a reveal: the character again, on its Links tab (legacy). */
  readonly showRevealed: (characterId: number) => Promise<void>;
  /** Closes the reveal dialog; resolves once it's closed. */
  readonly closeRevealForm: () => Promise<void>;
  readonly runRequest: RunRequest;
  /** Failures outside a request, shown in the error dialog. */
  readonly showError: (error: unknown) => void;
  /**
   * Background failures (the blame, the revealers, Edit, log pages): legacy
   * marked the page (`Session.onError`).
   */
  readonly reportError: (error: unknown) => void;
}

const CLOSED_EDITOR: RevealEditorState = Object.freeze({
  open: false,
  status: LOADING_STATUS.NONE,
  draft: EMPTY_DRAFT,
});

export function playerOptions(
  players: readonly ProPlayer[],
): readonly FilteredOption<number>[] {
  return players.flatMap((player) =>
    player.id == null
      ? []
      : [{ value: player.id, label: proPlayerLabel(player) }],
  );
}

// Null for a character without id (none in the character view).
function revealCharacterOf(member: LadderTeamMember): RevealCharacter | null {
  const { id, accountId } = member.character;
  return id == null
    ? null
    : { characterId: id, accountId, proPlayerId: member.proId ?? null };
}

// The log's cursor as the pages' opaque `after` string.
function encodeCursor(entry: AuditLogEntry): string {
  return JSON.stringify({ created: entry.created, id: entry.id });
}

function decodeCursor(after: string): RevealLogCursor {
  const value: unknown = JSON.parse(after);
  if (
    typeof value === "object" &&
    value !== null &&
    "created" in value &&
    "id" in value &&
    typeof value.created === "string" &&
    typeof value.id === "number"
  )
    return { created: value.created, id: value.id };
  throw new Error(`Invalid log cursor: ${after}`);
}

// Loads once; the next call after a failure loads again.
function loadOnce(load: () => Promise<void>): () => Promise<void> {
  let loading: Promise<void> | null = null;
  return () => {
    loading ??= load().catch((error: unknown) => {
      loading = null;
      throw error;
    });
    return loading;
  };
}

export function createRevealController({
  client,
  shownCharacter,
  showRevealed,
  closeRevealForm,
  runRequest,
  showError,
  reportError,
}: RevealControllerOptions): RevealController {
  const store = createStore<RevealState>(() => ({
    openId: 0,
    character: null,
    players: [],
    player: emptySelection(),
    blame: null,
    revealers: [],
    logEntities: NO_LOG_ENTITIES,
    editor: CLOSED_EDITOR,
  }));

  function updateEditor(changes: Partial<RevealEditorState>): void {
    store.setState({ editor: { ...store.getState().editor, ...changes } });
  }

  const isUnlink = () => store.getState().character?.proPlayerId != null;

  // Legacy `renderAndSelectProPlayer`: an imported or saved player.
  function addPlayer(player: ProPlayer): void {
    const players = withProPlayer(store.getState().players, player);
    store.setState({
      players,
      player:
        isUnlink() || player.id == null
          ? store.getState().player
          : pickSelection(playerOptions(players), player.id),
    });
  }

  // Legacy: the page rendered every pro player; loaded once here.
  const loadPlayers = loadOnce(async () => {
    const players = await fetchProPlayers(client);
    store.setState({ players: [...players, ...store.getState().players] });
  });

  const loadRevealers = loadOnce(async () => {
    const revealers = await fetchRevealers(client);
    store.setState({
      revealers: [...revealers].sort((a, b) => (a.id ?? 0) - (b.id ?? 0)),
    });
  });

  // Legacy entity cache (`GroupUtil.getGroup(…, true)`): only unknown ids.
  async function loadEntities(ids: GroupIds): Promise<void> {
    const { accounts, proPlayers } = store.getState().logEntities;
    const missing = {
      ...ids,
      accountId: ids.accountId.filter((id) => !accounts.has(id)),
      proPlayerId: ids.proPlayerId.filter((id) => !proPlayers.has(id)),
    };
    if (isEmptyGroup(missing)) return;
    const group = await unwrap(
      client.GET("/api/entities", { params: { query: groupQuery(missing) } }),
    );
    if (group !== null)
      store.setState({
        logEntities: withLogEntities(store.getState().logEntities, group),
      });
  }

  function loadLogEntities(entries: readonly RevealLogEntry[]): Promise<void> {
    return loadEntities(logEntityIds(entries));
  }

  async function loadBlame(character: RevealCharacter, openId: number) {
    const entry = revealEntry(
      await fetchRevealLog(
        client,
        { accountId: character.accountId, action: "INSERT" },
        null,
      ),
    );
    if (entry === undefined) return;
    const authorId = entry.authorAccountId;
    if (authorId != null)
      await loadEntities(groupIds({ accountId: [authorId] }));
    const author =
      authorId == null
        ? undefined
        : store.getState().logEntities.accounts.get(authorId)?.battleTag;
    if (store.getState().openId === openId)
      store.setState({
        blame: { author: author ?? "System", created: entry.created },
      });
  }

  function open(): void {
    const member = shownCharacter();
    const character = member === null ? null : revealCharacterOf(member);
    const openId = store.getState().openId + 1;
    store.setState({
      openId,
      character,
      player: emptySelection(),
      blame: null,
    });
    void loadPlayers()
      .then(() => {
        const proPlayerId = store.getState().character?.proPlayerId;
        if (store.getState().openId === openId && proPlayerId != null)
          store.setState({
            player: pickSelection(
              playerOptions(store.getState().players),
              proPlayerId,
            ),
          });
      })
      .catch((error: unknown) => {
        showError(error);
      });
    if (character?.proPlayerId != null)
      loadBlame(character, openId).catch(reportError);
    loadRevealers().catch(reportError);
  }

  return {
    getState: store.getState,
    subscribe: store.subscribe,
    open,
    searchPlayer: (search) => {
      if (isUnlink()) return;
      store.setState({
        player: searchSelection(
          store.getState().player,
          playerOptions(store.getState().players),
          search,
        ),
      });
    },
    pickPlayer: (proPlayerId) => {
      store.setState({
        player: pickSelection(
          playerOptions(store.getState().players),
          proPlayerId,
        ),
      });
    },
    movePlayer: (down) => {
      store.setState({
        player: moveSelection(
          store.getState().player,
          playerOptions(store.getState().players),
          down,
        ),
      });
    },
    submit: async () => {
      const { character, player } = store.getState();
      if (character === null || player.selected === null) return;
      const proPlayerId = player.selected;
      const revealed = await runRequest(async () => {
        await setAccountProPlayer(
          client,
          character.accountId,
          proPlayerId,
          character.proPlayerId == null,
        );
      });
      if (!revealed) return;
      await closeRevealForm();
      await showRevealed(character.characterId);
    },
    importProfile: async (url) => {
      await runRequest(async () => {
        addPlayer(await importProPlayer(client, url));
      });
    },
    editPlayer: async () => {
      const proPlayerId = store.getState().player.selected;
      if (proPlayerId === null) {
        store.setState({ editor: { ...CLOSED_EDITOR, open: true } });
        return;
      }
      updateEditor({ status: LOADING_STATUS.IN_PROGRESS });
      try {
        const group = await unwrap(
          client.GET("/api/entities", {
            params: { query: { proPlayerId: [proPlayerId] } },
          }),
        );
        const player: LadderProPlayer | undefined = group?.proPlayers?.[0];
        if (player === undefined) throw new Error("Pro player not found");
        updateEditor({
          status: LOADING_STATUS.COMPLETE,
          draft: draftOf(player),
          open: true,
        });
      } catch (error) {
        // Legacy `Session.load` without errors: the indicator only.
        updateEditor({ status: LOADING_STATUS.ERROR });
        reportError(error);
      }
    },
    newPlayer: () => {
      store.setState({ editor: { ...CLOSED_EDITOR, open: true } });
    },
    toggleEditor: () => {
      updateEditor({ open: !store.getState().editor.open });
    },
    updateDraft: (change) => {
      updateEditor({ draft: change(store.getState().editor.draft) });
    },
    // Legacy `Session.load(…, true)`: the section's indicator, the error dialog.
    savePlayer: async (form) => {
      updateEditor({ status: LOADING_STATUS.IN_PROGRESS });
      let player: LadderProPlayer;
      try {
        player = await editProPlayer(client, form);
      } catch (error) {
        updateEditor({ status: LOADING_STATUS.ERROR });
        showError(error);
        return;
      }
      if (player.proPlayer != null) addPlayer(player.proPlayer);
      updateEditor({ status: LOADING_STATUS.COMPLETE, draft: draftOf(player) });
    },
    loadLogPage: async (filter, after) => {
      try {
        const entries = (
          await fetchRevealLog(
            client,
            filter,
            after === null ? null : decodeCursor(after),
          )
        ).map(parseLogEntry);
        await loadLogEntities(entries);
        const last = entries.at(-1);
        // Legacy: pages until an empty one.
        return {
          items: entries,
          after: last === undefined ? null : encodeCursor(last.entry),
        };
      } catch (error) {
        // Legacy `Session.load`: the indicator shows it, the page is marked.
        reportError(error);
        throw error;
      }
    },
  };
}
