import { describe, expect, it } from "vitest";
import type { AuditLogEntry } from "../../core/queries/reveal";
import {
  logAuthorName,
  logDataRows,
  logEntityIds,
  logEntityLinks,
  NO_LOG_ENTITIES,
  parseLogEntry,
  proPlayerLabel,
  revealEntry,
  withLogEntities,
  withProPlayer,
} from "./model";

function entry(changes: Partial<AuditLogEntry>): AuditLogEntry {
  return {
    id: 1,
    created: "2020-01-01T00:00:00Z",
    schema: "public",
    table: "pro_player",
    action: "INSERT",
    data: "{}",
    changedData: null,
    authorAccountId: null,
    ...changes,
  };
}

const LINK = entry({
  table: "pro_player_account",
  action: "DELETE",
  data: '{"protected": null, "account_id": 5, "pro_player_id": 8, "revealer_account_id": 2}',
  authorAccountId: 2,
});

const ENTITIES = withLogEntities(NO_LOG_ENTITIES, {
  characters: [],
  clans: [],
  accounts: [
    { id: 2, battleTag: "staff#10", partition: "GLOBAL" },
    { id: 5, battleTag: "f#5", partition: "GLOBAL" },
  ],
  proPlayers: [{ proPlayer: { id: 8, nickname: "Quill", country: "GB" } }],
});

describe("reveal model", () => {
  it("labels pro players like legacy", () => {
    expect(proPlayerLabel({ nickname: "Quill" })).toBe("Quill");
    expect(
      proPlayerLabel({ nickname: "Quill", name: "Ada Quill", country: "GB" }),
    ).toBe("Quill, Ada Quill 🇬🇧");
  });

  it("adds or replaces pro players", () => {
    const players = [{ id: 1, nickname: "A" }];
    expect(withProPlayer(players, { id: 1, nickname: "B" })).toEqual([
      { id: 1, nickname: "B" },
    ]);
    expect(withProPlayer(players, { id: 2, nickname: "C" })).toHaveLength(2);
  });

  it("collects the entities the entries name, authors included", () => {
    const ids = logEntityIds([
      parseLogEntry(LINK),
      parseLogEntry(entry({ data: '{"id": 8, "aligulac_id": 3}' })),
    ]);
    expect(ids.accountId).toEqual([5, 2]);
    expect(ids.proPlayerId).toEqual([8]);
    expect(ids.characterId).toEqual([]);
  });

  it("links the known accounts and players in column order", () => {
    expect(
      logEntityLinks(parseLogEntry(LINK), ENTITIES).map((link) => link.text),
    ).toEqual(["5", "Quill 🇬🇧"]);
    expect(logEntityLinks(parseLogEntry(LINK), NO_LOG_ENTITIES)).toEqual([]);
  });

  it("names authors: the account, its id, or the system", () => {
    expect(logAuthorName(LINK, ENTITIES.accounts)).toBe("staff#10");
    expect(logAuthorName(LINK, NO_LOG_ENTITIES.accounts)).toBe("2");
    expect(logAuthorName(entry({}), ENTITIES.accounts)).toBe("System");
  });

  it("shows the data columns and changes by table and action", () => {
    expect(logDataRows(parseLogEntry(LINK))).toEqual([]);
    expect(
      logDataRows(
        parseLogEntry(
          entry({
            table: "social_media_link",
            data: '{"pro_player_id": 8, "url": "https://x"}',
          }),
        ),
      ),
    ).toEqual([{ column: "url", value: "https://x", changedValue: undefined }]);
    expect(
      logDataRows(
        parseLogEntry(
          entry({
            action: "UPDATE",
            data: '{"name": "Ada", "country": null}',
            changedData: '{"name": "Ada Quill"}',
          }),
        ),
      ),
    ).toEqual([
      { column: "name", value: "Ada", changedValue: "Ada Quill" },
      { column: "country", value: "null", changedValue: undefined },
    ]);
  });

  it("finds the entry that revealed the account", () => {
    expect(revealEntry([entry({ table: "pro_player" }), LINK])?.table).toBe(
      "pro_player_account",
    );
    expect(revealEntry([])).toBeUndefined();
  });
});
