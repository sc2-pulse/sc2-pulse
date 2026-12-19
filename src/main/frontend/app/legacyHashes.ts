// Legacy tab hashes (plan §11.1): legacy URLs named the shown tab in the
// fragment (`?type=character&id=1#player-stats-matches`). The server's 301
// keeps the fragment (browsers carry it over), the app replaces it with the
// tab's route. Fragments that aren't legacy tabs stay.

/** Hash → route path, for tabs whose route doesn't depend on the path. */
const SECTION_TABS: Readonly<Record<string, string>> = {
  online: "/stats/online",
  settings: "/settings",
  "search-all": "/search/players",
  search: "/search/players",
  "search-clan": "/search/clans",
  "search-team": "/search/teams",
  "search-stream": "/search/streams",
  "search-vod": "/search/vods",
  personal: "/personal",
  "personal-characters": "/personal/characters",
  "personal-following": "/personal/ladder",
  "personal-following-characters": "/personal/following",
  "all-character-reports": "/personal/reports",
  "personal-account": "/personal/account",
};

/** Stats section tabs → path suffix after the ladder's filter. */
const STATS_TABS: Readonly<Record<string, string>> = {
  "ladder-top": "/ladder",
  "stats-global": "/ladder/activity",
  "stats-race": "/ladder/race",
  "stats-match-up": "/stats/match-up",
  "stats-league": "/ladder/league",
  "stats-region": "/ladder/region",
  "stats-tier": "/ladder/tier",
};

const CHARACTER_TABS: Readonly<Record<string, string>> = {
  "player-stats-mmr": "",
  "player-stats-history": "/teams",
  "player-stats-characters": "/characters",
  "player-stats-matches": "/matches",
  "player-stats-player": "/links",
};

const GROUP_TABS: Readonly<Record<string, string>> = {
  "group-group": "/group",
  "group-teams": "/group/teams",
  "group-characters": "/group/characters",
  "group-matches": "/group/matches",
  "group-clan": "/group/clan-history",
  "group-links": "/group/links",
};

const TEAM_HISTORY_TABS: Readonly<Record<string, string>> = {
  "team-mmr-history": "/team/history",
  "team-mmr-teams": "/team/history/teams",
};

const CHARACTER_PATH = /^\/character\/(\d+)(?:\/[a-z-]+)?$/;

function lookup(
  table: Readonly<Record<string, string>>,
  hash: string,
): string | undefined {
  return Object.hasOwn(table, hash) ? table[hash] : undefined;
}

/**
 * The route path of a legacy tab hash shown on `path` (router paths, no
 * context path); null if the hash isn't a legacy tab there.
 *
 * @param hash the fragment without `#`
 */
export function legacyHashPath(path: string, hash: string): string | null {
  const section = lookup(SECTION_TABS, hash);
  if (section !== undefined) return section;
  // Stats tabs need the ladder's filter: without one (the bare page) they
  // stay on the form.
  const stats = lookup(STATS_TABS, hash);
  if (stats !== undefined)
    return path === "/" ? "/" : path.startsWith("/ladder") ? stats : null;
  if (hash === "stats") return path.startsWith("/ladder") ? null : "/";
  const character = CHARACTER_PATH.exec(path);
  const characterTab = lookup(CHARACTER_TABS, hash);
  if (character !== null && characterTab !== undefined)
    return `/character/${character[1] ?? ""}${characterTab}`;
  if (path.startsWith("/group")) return lookup(GROUP_TABS, hash) ?? null;
  if (path.startsWith("/team/history"))
    return lookup(TEAM_HISTORY_TABS, hash) ?? null;
  return null;
}
