// The revealer log's pages and who revealed an account, with the accounts and
// pro players they name.

import { unwrap, type ApiClient } from "../../core/api/client";
import {
  groupIds,
  groupQuery,
  isEmptyGroup,
  type GroupIds,
} from "../../core/domain/group";
import type { QueryDefinition } from "../../core/queries/query";
import {
  fetchRevealLog,
  type AuditLogEntry,
  type RevealLogCursor,
  type RevealLogFilter,
} from "../../core/queries/reveal";
import type { CursorPage } from "../../ui/useCursorPages";
import {
  LOG_SYSTEM_USER_NAME,
  logEntityIds,
  NO_LOG_ENTITIES,
  parseLogEntry,
  revealEntry,
  withLogEntities,
  type LogEntities,
  type RevealLogEntry,
} from "./model";

/** An entry with the entities its page names. */
export interface RevealLogItem {
  readonly entry: RevealLogEntry;
  readonly entities: LogEntities;
}

/** Legacy `RevealUtil.blame`: who revealed the account, when. */
export interface RevealBlame {
  readonly author: string;
  readonly created: string;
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

async function fetchEntities(
  client: ApiClient,
  ids: GroupIds,
): Promise<LogEntities> {
  if (isEmptyGroup(ids)) return NO_LOG_ENTITIES;
  const group = await unwrap(
    client.GET("/api/entities", { params: { query: groupQuery(ids) } }),
  );
  return group === null
    ? NO_LOG_ENTITIES
    : withLogEntities(NO_LOG_ENTITIES, group);
}

/** A page of the revealer log after the cursor. */
export function revealLogPageQuery(
  client: ApiClient,
  filter: RevealLogFilter,
  after: string | null,
): QueryDefinition<CursorPage<RevealLogItem>> {
  return {
    queryKey: ["reveal-log", filter, after],
    queryFn: async () => {
      const entries = (
        await fetchRevealLog(
          client,
          filter,
          after === null ? null : decodeCursor(after),
        )
      ).map(parseLogEntry);
      const entities = await fetchEntities(client, logEntityIds(entries));
      const last = entries.at(-1);
      return {
        items: entries.map((entry) => ({ entry, entities })),
        // Legacy: pages until an empty one.
        after: last === undefined ? null : encodeCursor(last.entry),
      };
    },
  };
}

/** Who revealed the account; null if the log doesn't know. */
export function revealBlameQuery(
  client: ApiClient,
  accountId: number,
): QueryDefinition<RevealBlame | null> {
  return {
    queryKey: ["reveal-blame", accountId],
    queryFn: async () => {
      const entry = revealEntry(
        await fetchRevealLog(client, { accountId, action: "INSERT" }, null),
      );
      if (entry === undefined) return null;
      const authorId = entry.authorAccountId;
      const { accounts } = await fetchEntities(
        client,
        groupIds({ accountId: authorId == null ? [] : [authorId] }),
      );
      const author =
        authorId == null ? undefined : accounts.get(authorId)?.battleTag;
      return {
        author: author ?? LOG_SYSTEM_USER_NAME,
        created: entry.created,
      };
    },
  };
}
