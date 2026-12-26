import { describe, expect, it } from "vitest";
import { legacyHashPath } from "./legacyHashes";

describe("legacyHashPath", () => {
  it.each([
    ["/", "online", "/stats/online"],
    ["/", "settings", "/personal/settings"],
    ["/", "search-all", "/search/players"],
    ["/", "search", "/search/players"],
    ["/", "search-vod", "/search/vods"],
    ["/", "personal", "/personal"],
    ["/", "personal-following", "/personal/ladder"],
    ["/", "personal-following-characters", "/personal/following"],
    ["/", "all-character-reports", "/personal/reports"],
    // Stats tabs need the ladder's filter: the bare page keeps the form.
    ["/", "stats", "/"],
    ["/", "stats-race", "/"],
    ["/ladder", "ladder-top", "/ladder"],
    ["/ladder", "stats-global", "/ladder/activity"],
    ["/ladder", "stats-match-up", "/stats/match-up"],
    ["/ladder", "stats-tier", "/ladder/tiers"],
    ["/character/12", "player-stats-mmr", "/character/12"],
    ["/character/12", "player-stats-history", "/character/12/teams"],
    ["/character/12", "player-stats-player", "/character/12/links"],
    ["/group", "group-clan", "/group/clan-history"],
    ["/group", "group-group", "/group"],
    ["/team/history", "team-mmr-teams", "/team/history/teams"],
  ])("maps %s#%s to %s", (path, hash, target) => {
    expect(legacyHashPath(path, hash)).toBe(target);
  });

  it.each([
    ["/", "unknown"],
    ["/ladder", "stats"],
    ["/personal/settings", "player-stats-matches"],
    ["/group", "team-mmr-teams"],
    ["/search/clans", "stats-race"],
  ])("leaves %s#%s alone", (path, hash) => {
    expect(legacyHashPath(path, hash)).toBeNull();
  });
});
