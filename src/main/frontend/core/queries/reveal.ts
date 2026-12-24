import type { components } from "@generated/api-schema";
import { unwrap, type ApiClient } from "../api/client";
import type { LadderProPlayer } from "./characters";
import type { QueryDefinition } from "./query";

export type ProPlayer = components["schemas"]["ProPlayer"];
export type ProPlayerForm = components["schemas"]["ProPlayerForm"];
export type AuditLogEntry = components["schemas"]["AuditLogEntry"];
export type AuditLogAction = AuditLogEntry["action"];
export type Account = components["schemas"]["Account"];

// Every audit log action in the API's order, checked against the API's by the
// compiler.
const AUDIT_LOG_ACTION_NAMES: Readonly<Record<AuditLogAction, true>> =
  Object.freeze({ INSERT: true, UPDATE: true, DELETE: true, TRUNCATE: true });

export function isAuditLogAction(name: string): name is AuditLogAction {
  return Object.hasOwn(AUDIT_LOG_ACTION_NAMES, name);
}

export const AUDIT_LOG_ACTIONS: readonly AuditLogAction[] = Object.freeze(
  Object.keys(AUDIT_LOG_ACTION_NAMES).filter(isAuditLogAction),
);

/** The position after a log entry: its time and id. */
export interface RevealLogCursor {
  readonly created: string;
  readonly id: number;
}

export interface RevealLogFilter {
  /** Entries about the account (its data's `account_id`). */
  readonly accountId?: number;
  readonly authorAccountId?: number;
  readonly action?: AuditLogAction;
  /** Sent only when set, like legacy. */
  readonly excludeSystemAuthor?: boolean;
}

// Legacy `RevealUtil.getLog` page size.
export const REVEAL_LOG_PAGE_SIZE = 30;

/** Every pro player (legacy: server-rendered into the reveal modal). */
export function proPlayersQuery(
  client: ApiClient,
): QueryDefinition<readonly ProPlayer[]> {
  return {
    queryKey: ["pro-players"],
    queryFn: async () =>
      (await unwrap(client.GET("/api/revealed/players"))) ?? [],
  };
}

/** Legacy `RevealUtil.reveal`: links (POST) or unlinks (DELETE) an account. */
export async function setAccountProPlayer(
  client: ApiClient,
  accountId: number,
  proPlayerId: number,
  linked: boolean,
): Promise<void> {
  const params = { path: { accountId, proPlayerId } };
  await unwrap(
    linked
      ? client.POST("/api/reveal/{accountId}/{proPlayerId}", {
          params,
          parseAs: "text",
        })
      : client.DELETE("/api/reveal/{accountId}/{proPlayerId}", {
          params,
          parseAs: "text",
        }),
  );
}

/**
 * Legacy `RevealUtil.importProfile`: imports an Aligulac profile, a form body.
 * 404: nothing to import.
 */
export async function importProPlayer(
  client: ApiClient,
  url: string,
): Promise<ProPlayer> {
  const player = await unwrap(
    client.POST("/api/reveal/import", {
      body: { url },
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
    }),
  );
  if (player === null) throw new Error("No imported pro player");
  return player;
}

/** Legacy `RevealUtil.saveProPlayer`: creates or edits a pro player. */
export async function editProPlayer(
  client: ApiClient,
  form: ProPlayerForm,
): Promise<LadderProPlayer> {
  const player = await unwrap(
    client.POST("/api/reveal/player/edit", { body: form }),
  );
  if (player === null) throw new Error("No edited pro player");
  return player;
}

/**
 * Legacy `RevealUtil.getLog`: a page of the revealer log, newest first, after
 * the cursor. 404: no entries.
 */
export async function fetchRevealLog(
  client: ApiClient,
  filter: RevealLogFilter,
  cursor: RevealLogCursor | null,
): Promise<readonly AuditLogEntry[]> {
  const page = await unwrap(
    client.GET("/api/reveal/log", {
      params: {
        query: {
          limit: REVEAL_LOG_PAGE_SIZE,
          ...(cursor === null
            ? {}
            : { idCursor: cursor.id, createdCursor: cursor.created }),
          ...filter,
        },
      },
    }),
    { allowedStatuses: [200, 404] },
  );
  return page?.result ?? [];
}

/** Legacy `RevealUtil.getRevealers`: accounts with the REVEALER role, by id. */
export function revealersQuery(
  client: ApiClient,
): QueryDefinition<readonly Account[]> {
  return {
    queryKey: ["revealers"],
    queryFn: async () => {
      const revealers = await unwrap(
        client.GET("/api/user/role/{role}", {
          params: { path: { role: "REVEALER" } },
        }),
        { allowedStatuses: [200, 404] },
      );
      return [...(revealers ?? [])].sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
    },
  };
}
