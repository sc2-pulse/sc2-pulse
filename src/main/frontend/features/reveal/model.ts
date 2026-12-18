// The reveal view's pure logic (legacy RevealUtil.js).

import { groupIds, type GroupIds } from "../../core/domain/group";
import { countryCodeToEmoji } from "../../core/domain/strings";
import type { LadderProPlayer } from "../../core/queries/characters";
import type { GroupEntities } from "../../core/queries/group";
import type {
  Account,
  AuditLogAction,
  AuditLogEntry,
  ProPlayer,
} from "../../core/queries/reveal";
import { accountName } from "../group";

/** The log's author name of entries without an author. */
export const LOG_SYSTEM_USER_NAME = "System";

/** Legacy `RevealUtil.renderProPlayer`: `nickname, name 🇺🇸`. */
export function proPlayerLabel(player: ProPlayer): string {
  return (
    player.nickname +
    (player.name ? `, ${player.name}` : "") +
    (player.country ? ` ${countryCodeToEmoji(player.country)}` : "")
  );
}

/** The pro players with `player` added or replaced (imported, saved). */
export function withProPlayer(
  players: readonly ProPlayer[],
  player: ProPlayer,
): readonly ProPlayer[] {
  return players.some((existing) => existing.id === player.id)
    ? players.map((existing) => (existing.id === player.id ? player : existing))
    : [...players, player];
}

/** A log entry with its parsed row data. */
export interface RevealLogEntry {
  readonly entry: AuditLogEntry;
  readonly data: Readonly<Record<string, unknown>>;
  /** The changed fields' new values (updates), null otherwise. */
  readonly changedData: Readonly<Record<string, unknown>> | null;
}

function parseObject(json: string): Readonly<Record<string, unknown>> {
  const value: unknown = JSON.parse(json);
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new Error(`Invalid log entry data: ${json}`);
  return Object.fromEntries(Object.entries(value));
}

export function parseLogEntry(entry: AuditLogEntry): RevealLogEntry {
  return {
    entry,
    data: parseObject(entry.data),
    changedData: entry.changedData ? parseObject(entry.changedData) : null,
  };
}

type EntityParameter = "characterId" | "accountId" | "proPlayerId" | "clanId";

// The group parameters of a row's id columns (legacy `GroupUtil.PARAMETER_KEYS`).
const ENTITY_PARAMETERS: Readonly<Record<string, EntityParameter>> = {
  character_id: "characterId",
  account_id: "accountId",
  pro_player_id: "proPlayerId",
  clan_id: "clanId",
};

function entityIds(
  entry: RevealLogEntry,
): readonly (readonly [EntityParameter, number])[] {
  return Object.entries(entry.data).flatMap(([column, value]) => {
    const parameter = Object.hasOwn(ENTITY_PARAMETERS, column)
      ? ENTITY_PARAMETERS[column]
      : undefined;
    return parameter !== undefined && typeof value === "number"
      ? [[parameter, value] as const]
      : [];
  });
}

/**
 * Legacy `RevealUtil.fillLogModel`: the entities the entries name (their
 * rows' ids and authors), each id once.
 */
export function logEntityIds(entries: readonly RevealLogEntry[]): GroupIds {
  const ids: Record<EntityParameter, Set<number>> = {
    characterId: new Set(),
    accountId: new Set(),
    proPlayerId: new Set(),
    clanId: new Set(),
  };
  for (const entry of entries) {
    for (const [parameter, id] of entityIds(entry)) ids[parameter].add(id);
    const author = entry.entry.authorAccountId;
    if (author != null) ids.accountId.add(author);
  }
  return groupIds({
    characterId: [...ids.characterId],
    accountId: [...ids.accountId],
    proPlayerId: [...ids.proPlayerId],
    clanId: [...ids.clanId],
  });
}

/** Loaded log entities by id (legacy `RevealUtil` log model). */
export interface LogEntities {
  readonly accounts: ReadonlyMap<number, Account>;
  readonly proPlayers: ReadonlyMap<number, LadderProPlayer>;
}

export const NO_LOG_ENTITIES: LogEntities = Object.freeze({
  accounts: new Map(),
  proPlayers: new Map(),
});

export function withLogEntities(
  entities: LogEntities,
  group: GroupEntities,
): LogEntities {
  const accounts = new Map(entities.accounts);
  for (const account of group.accounts ?? [])
    if (account.id != null) accounts.set(account.id, account);
  const proPlayers = new Map(entities.proPlayers);
  for (const player of group.proPlayers ?? []) {
    const id = player.proPlayer?.id;
    if (id != null) proPlayers.set(id, player);
  }
  return { accounts, proPlayers };
}

/** A link to an entity the entry names. */
export interface LogEntityLink {
  readonly ids: GroupIds;
  readonly text: string;
}

/**
 * Legacy `RevealUtil.renderLogEntryEntities`: group links of the accounts and
 * pro players the entry names, in column order; unknown ones are skipped.
 */
export function logEntityLinks(
  entry: RevealLogEntry,
  entities: LogEntities,
): readonly LogEntityLink[] {
  return entityIds(entry).flatMap(([parameter, id]) => {
    if (parameter === "accountId") {
      const account = entities.accounts.get(id);
      return account === undefined
        ? []
        : [{ ids: groupIds({ accountId: [id] }), text: accountName(account) }];
    }
    if (parameter === "proPlayerId") {
      const proPlayer = entities.proPlayers.get(id)?.proPlayer;
      return proPlayer == null
        ? []
        : [
            {
              ids: groupIds({ proPlayerId: [id] }),
              text: proPlayerLabel(proPlayer),
            },
          ];
    }
    return [];
  });
}

/** The entry's author: the account, its id if unknown, or the system. */
export function logAuthorName(
  entry: AuditLogEntry,
  accounts: ReadonlyMap<number, Account>,
): string {
  const id = entry.authorAccountId;
  if (id == null) return LOG_SYSTEM_USER_NAME;
  const account = accounts.get(id);
  return account === undefined ? String(id) : accountName(account);
}

/** A row of the entry's data table. */
export interface LogDataRow {
  readonly column: string;
  readonly value: string;
  /** The new value of a changed column, undefined if unchanged. */
  readonly changedValue: string | undefined;
}

// Legacy `RevealUtil.getLogEntryDataRenderKeys`.
function dataColumns(entry: RevealLogEntry): readonly string[] {
  const { table, action } = entry.entry;
  const insertOrDelete = action === "INSERT" || action === "DELETE";
  if (table === "pro_player_account" && insertOrDelete) return [];
  if (table === "social_media_link" && insertOrDelete) return ["url"];
  return Object.keys(entry.data);
}

/** Legacy `RevealUtil.renderLogEntryData`: the row's columns, changes. */
export function logDataRows(entry: RevealLogEntry): readonly LogDataRow[] {
  return dataColumns(entry).map((column) => {
    const changed = entry.changedData;
    return {
      column,
      value: String(entry.data[column]),
      changedValue:
        changed !== null && Object.hasOwn(changed, column)
          ? String(changed[column])
          : undefined,
    };
  });
}

/** Legacy `RevealUtil.getLogActionClass`. */
export const LOG_ACTION_CLASSES: Readonly<Record<AuditLogAction, string>> = {
  INSERT: "text-success",
  UPDATE: "text-warning",
  DELETE: "text-danger",
  TRUNCATE: "",
};

/**
 * Legacy `RevealUtil.blame`: the entry that revealed an account, the first
 * `pro_player_account` insert of its log.
 */
export function revealEntry(
  entries: readonly AuditLogEntry[],
): AuditLogEntry | undefined {
  return entries.find((entry) => entry.table === "pro_player_account");
}
