import type { Page } from "@playwright/test";
import { settle, type ApiRequestMatcher } from "./harness/test";

// Data of TestDbInitializer#setupData: season 1, characters 1-280, clans 1-2.
// The canonical form: all regions and leagues, the default sort.
const LADDER = "/ladder?season=1&queue=LOTV_1V1&teamType=ARRANGED";
const CHARACTER = "/character/1";
const CLAN_GROUP = "/group?clanId=1";
const CHARACTER_GROUP = "/group?characterId=1";
// The first ladder team, ScreenshotFixturesIT#FIRST_LADDER_TEAM.
const TEAM_HISTORY = "/team/history?teamLegacyUid=201-0-5-1.2790.4";

// ScreenshotFixturesIT.SIGNED_IN_USER: TestDbInitializer's signed-in account
// (the first character's), which follows the streamers with ladder teams.
const SIGNED_IN = "user";
// ScreenshotFixturesIT.STAFF_USER: a MODERATOR and REVEALER, for role-gated views.
const STAFF = "staff";
// ScreenshotFixturesIT.FOLLOWED_CHARACTER_ID: a streamer the signed-in user follows.
const FOLLOWED_CHARACTER_ID = 250;
const FOLLOWED_CHARACTER = `/character/${String(FOLLOWED_CHARACTER_ID)}`;
// ScreenshotFixturesIT.REVEAL_CHARACTER_ID: not revealed, the reveal view offers to reveal it.
const REVEAL_CHARACTER = "/character/5";
// TestDbInitializer#createReports: the first character's reports, only staff sees them.
const CHARACTER_REPORTS = {
  pathname: "/api/character/report/list/1",
  empty: [],
};

export const STATES = ["loading", "empty", "error"] as const;
export type State = (typeof STATES)[number];

/** An API request the view shows, with an empty response of the same shape. */
export interface DataSource extends ApiRequestMatcher {
  empty: unknown;
  // States that look different from the populated view and that legacy handles; all by default.
  states?: readonly State[];
}

// Legacy throws a TypeError on errors of these requests (caught and logged, no error state).
const LOADING_ONLY: readonly State[] = ["loading"];

export interface View {
  name: string;
  url: string;
  // The default viewport otherwise (playwright.config.mts).
  viewport?: { width: number; height: number };
  // Interactions after the page has loaded, like a user would do.
  steps?: (page: Page) => Promise<void>;
  // The view's own data; loading, empty and error states replace all of it (states.spec.ts).
  data?: readonly DataSource[];
  /** The signed-in user ({@link SIGNED_IN}, {@link STAFF}); anonymous by default. */
  user?: string;
}

// sc2.css shows the side columns (featured streams) from 1900px on.
const WIDE_VIEWPORT = { width: 1920, height: 1080 };
const NO_STREAMS = { streams: [], errors: [] };

const NO_NAVIGATION = { before: null, after: null };
const EMPTY_PAGE = { result: [], navigation: NO_NAVIGATION };

const LADDER_STATS = {
  pathname:
    "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU,KR,CN" +
    "/BRONZE,SILVER,GOLD,PLATINUM,DIAMOND,MASTER,GRANDMASTER",
  empty: [],
};
const ACTIVITY = { pathname: "/api/stats/activity", empty: {} };
const CHARACTER_TEAMS = { pathname: "/api/character-teams", empty: [] };
const CHARACTER_MATCHES = {
  pathname: "/api/character-matches",
  empty: EMPTY_PAGE,
};
const TEAM_HISTORIES = { pathname: "/api/team-histories", empty: [] };
const ENTITIES = {
  pathname: "/api/entities",
  empty: { characters: [], clans: [], proPlayers: [], accounts: [] },
};

async function click(page: Page, selector: string): Promise<void> {
  await page.locator(selector).click();
  await settle(page);
}

/** Clicks the first `count` buffer toggles of `selector`. */
async function addToBuffer(
  page: Page,
  selector: string,
  count: number,
): Promise<void> {
  for (let index = 0; index < count; index++)
    await page.locator(selector).nth(index).click();
  await settle(page);
}

// The title's report flag expands the reports; none without reports.
async function expandReports(page: Page): Promise<void> {
  const flag = page.locator("#player-info-title .player-flag-class-cheater");
  if ((await flag.count()) > 0)
    await click(page, "#player-info-title .player-flag-class-cheater");
}

// The moderators' reports tab of the personal section.
async function showAllReports(page: Page): Promise<void> {
  await click(page, "#personal-tab");
  await click(page, "#all-character-reports-tab");
}

// The reveal view of the shown character (REVEALER).
async function showReveal(page: Page): Promise<void> {
  await click(page, "#player-info .modal-footer button.btn-info");
}

async function submit(page: Page, formSelector: string): Promise<void> {
  await click(page, `${formSelector} button[type="submit"]`);
}

/** Reloads the page: the route shows the URL the view wrote. */
async function reload(page: Page): Promise<void> {
  await page.reload();
  await settle(page);
}

// ">" of the top pagination (First is disabled on the first page).
async function nextLadderPage(page: Page): Promise<void> {
  await click(
    page,
    '#ladder-top nav[aria-label="Ladder navigation top"] ' +
      'li.page-item:not(.disabled) a[data-page-count="1"]',
  );
}

async function searchFollowingLadder(page: Page): Promise<void> {
  await click(page, "#personal-tab");
  await click(page, "#personal-following-tab");
  await submit(page, "#form-following-ladder");
}

// The VOD search with the default (empty) filters.
async function searchVods(page: Page): Promise<void> {
  await click(page, "#search-all-tab");
  await click(page, "#search-vod-tab");
  await submit(page, "#form-search-vod");
}

function tab(
  name: string,
  url: string,
  data: readonly DataSource[],
  ...tabSelectors: string[]
): View {
  return {
    name,
    url,
    data,
    steps: async (page) => {
      for (const selector of tabSelectors) {
        // Default tabs are active on open; clicking needs the view, which may have failed.
        if (!DEFAULT_TABS.has(selector)) await click(page, selector);
      }
    },
  };
}

const DEFAULT_TABS = new Set([
  "#player-stats-mmr-tab",
  "#group-group-tab",
  "#team-mmr-history-tab",
]);

const STATS_DATA: Readonly<Record<string, readonly DataSource[]>> = {
  global: [{ pathname: "/api/stats/player-base", empty: [] }, ACTIVITY],
  race: [ACTIVITY, LADDER_STATS],
  "match-up": [
    {
      pathname: "/api/stats/balance-reports",
      empty: {
        maps: {},
        seasons: {},
        leagues: {},
        tiers: {},
        specs: {},
        films: {},
        frames: [],
      },
    },
  ],
  league: [ACTIVITY, LADDER_STATS],
  region: [ACTIVITY, LADDER_STATS],
  tier: [{ pathname: "/api/tier-thresholds", empty: {} }],
};

const CHARACTER_DATA: Readonly<Record<string, readonly DataSource[]>> = {
  mmr: [TEAM_HISTORIES],
  history: [CHARACTER_TEAMS],
  // Linked characters come with the character's account, which always includes the character.
  characters: [
    {
      pathname: "/api/characters",
      query: { accountId: "1" },
      empty: [],
      states: LOADING_ONLY,
    },
  ],
  matches: [CHARACTER_MATCHES],
  // The recorded links are already empty (one entry per character, without links).
  player: [
    { pathname: "/api/character-links", empty: [], states: LOADING_ONLY },
  ],
};

const CLAN_GROUP_DATA: Readonly<Record<string, readonly DataSource[]>> = {
  group: [ENTITIES],
  teams: [CHARACTER_TEAMS],
  characters: [{ pathname: "/api/characters", empty: [] }],
  matches: [CHARACTER_MATCHES],
  clan: [
    {
      pathname: "/api/clan-histories",
      empty: {
        result: { characters: [], clans: [], events: [] },
        navigation: NO_NAVIGATION,
      },
    },
  ],
  // The clan's 140 active characters exceed the ReplayStats limit (20): no link request.
  links: [{ pathname: "/api/characters", empty: [] }],
};

function dataOf(
  data: Readonly<Record<string, readonly DataSource[]>>,
  key: string,
): readonly DataSource[] {
  const found = data[key];
  if (found === undefined) throw new Error(`no data sources for ${key}`);
  return found;
}

export const VIEWS: readonly View[] = [
  { name: "home", url: "/" },
  tab("settings", "/", [], "#settings-tab"),
  {
    name: "ladder",
    url: LADDER,
    data: [{ pathname: "/api/teams", empty: EMPTY_PAGE }],
  },
  {
    name: "ladder-page-2",
    url: LADDER,
    steps: nextLadderPage,
  },
  {
    // A link to a page: its cursor (`after`) in the URL.
    name: "ladder-page-2-link",
    url: LADDER,
    steps: async (page) => {
      await nextLadderPage(page);
      await reload(page);
    },
  },
  { name: "home-signed-in", url: "/", user: SIGNED_IN },
  {
    name: "personal-following",
    url: "/",
    user: SIGNED_IN,
    data: [{ pathname: "/api/my/following/ladder", empty: [] }],
    steps: searchFollowingLadder,
  },
  {
    // A following ladder link (`/personal/ladder?…`).
    name: "personal-following-link",
    url: "/",
    user: SIGNED_IN,
    steps: async (page) => {
      await searchFollowingLadder(page);
      await reload(page);
    },
  },
  // The personal tab's panes: the user's characters, the followed players'
  // characters, the account (BattleTag, roles, linked services).
  ...(
    [
      ["personal-characters", "#personal-characters-tab"],
      ["personal-following-characters", "#personal-following-characters-tab"],
      ["personal-account", "#personal-account-tab"],
    ] as const
  ).map(([name, tabSelector]) => ({
    name,
    url: "/",
    user: SIGNED_IN,
    steps: async (page: Page) => {
      await click(page, "#personal-tab");
      await click(page, tabSelector);
    },
  })),
  // The personal tab signed out: log in.
  {
    name: "personal-signed-out",
    url: "/",
    steps: (page) => click(page, "#personal-tab"),
  },
  // The follow button: the user's own character isn't followed.
  { name: "character-signed-in", url: CHARACTER, user: SIGNED_IN },
  { name: "character-followed", url: FOLLOWED_CHARACTER, user: SIGNED_IN },
  // Reports in every status with votes, the reveal button.
  {
    name: "character-staff",
    url: CHARACTER,
    user: STAFF,
    data: [CHARACTER_REPORTS],
    steps: expandReports,
  },
  {
    // The voters of a vote count.
    name: "character-staff-voters",
    url: CHARACTER,
    user: STAFF,
    steps: async (page) => {
      await expandReports(page);
      await page.locator("#character-reports .vote").first().hover();
      await page.locator(".popover").waitFor();
      await settle(page);
    },
  },
  // The report form of the character view.
  {
    name: "character-report-form",
    url: CHARACTER,
    steps: (page) => click(page, "#report-character-toggle"),
  },
  // The reveal view: TestDbInitializer#createRevealLog's entries of the staff user.
  {
    // Reveal: the player search finds the pro player the staff user created.
    name: "reveal",
    url: REVEAL_CHARACTER,
    user: STAFF,
    data: [{ pathname: "/api/reveal/log", empty: EMPTY_PAGE }],
    steps: async (page) => {
      await showReveal(page);
      await page.locator("#modal-reveal-player-input").fill("quill");
      await settle(page);
    },
  },
  // Unlink: the first character is revealed, by the system.
  {
    name: "reveal-unlink",
    url: CHARACTER,
    user: STAFF,
    steps: showReveal,
  },
  // The pro player's edit form.
  {
    name: "reveal-edit",
    url: CHARACTER,
    user: STAFF,
    steps: async (page) => {
      await showReveal(page);
      await click(page, "#pro-player-edit");
    },
  },
  // Every report with its votes, the unreviewed ones in the tab alerts.
  {
    name: "reports",
    url: "/",
    user: STAFF,
    data: [{ pathname: "/api/character/report/list", empty: [] }],
    steps: showAllReports,
  },
  {
    // The voters of a vote count.
    name: "reports-voters",
    url: "/",
    user: STAFF,
    steps: async (page) => {
      await showAllReports(page);
      await page.locator("#all-character-reports .vote").first().hover();
      await page.locator(".popover").waitFor();
      await settle(page);
    },
  },
  {
    // The reports the staff user hasn't voted on.
    name: "reports-only-unreviewed",
    url: "/",
    user: STAFF,
    steps: async (page) => {
      await showAllReports(page);
      await page.locator("#character-report-only-unreviewed").check();
      await submit(page, "#load-all-character-reports");
    },
  },
  ...Object.keys(STATS_DATA).map((stats) =>
    tab(
      `stats-${stats}`,
      LADDER,
      dataOf(STATS_DATA, stats),
      `#stats-${stats}-tab`,
    ),
  ),
  {
    name: "online",
    url: "/",
    data: [{ pathname: "/api/season/state/1578009600000/WEEK", empty: [] }],
    steps: async (page) => {
      await click(page, "#online-tab");
      await page.locator("#online-to").fill("2020-01-02");
      await submit(page, "#form-online");
    },
  },
  {
    name: "search-character",
    url: "/search/players?name=NovaStrike",
    data: [{ pathname: "/api/characters", empty: [] }],
  },
  {
    // A character opened in the app: the overlay over the section it was
    // opened from, which stays mounted (hidden) underneath.
    name: "search-character-overlay",
    url: "/search/players?name=NovaStrike",
    steps: (page) =>
      click(
        page,
        `#search-result-all a.player-link[data-character-id="${String(FOLLOWED_CHARACTER_ID)}"]`,
      ),
  },
  {
    // An invalid link: the bare section, the error dialog names the parameters.
    name: "ladder-invalid-params",
    url: "/ladder?season=x&queue=LOTV_1V1&teamType=ARRANGED",
  },
  {
    // The bare ladder (the Ladder tab before a search): the form only, no
    // error (human decision 2026-12-21).
    name: "ladder-bare",
    url: "/ladder",
  },
  {
    // An unknown path: the not-found page (the server's 404, plan §11.4).
    name: "not-found",
    url: "/ladder/nope",
  },
  {
    name: "search-clan",
    url: "/",
    data: [{ pathname: "/api/clans", empty: EMPTY_PAGE }],
    steps: async (page) => {
      await click(page, "#search-all-tab");
      await click(page, "#search-clan-tab");
      await submit(page, "#form-search-clan");
    },
  },
  {
    name: "search-team",
    url: "/",
    data: [{ pathname: "/api/teams", empty: [] }],
    steps: async (page) => {
      await click(page, "#search-all-tab");
      await click(page, "#search-team-tab");
      await submit(page, "#search-team");
    },
  },
  {
    name: "search-vod",
    url: "/",
    data: [{ pathname: "/api/matches", empty: EMPTY_PAGE }],
    steps: searchVods,
  },
  {
    name: "search-vod-more",
    url: "/",
    steps: async (page) => {
      await searchVods(page);
      // 3 pages: the last one hides the button
      await click(page, "#load-more-matches-vod");
      await click(page, "#load-more-matches-vod");
    },
  },
  tab(
    "search-stream",
    "/",
    // lax=false is the featured streams sidebar
    [
      {
        pathname: "/api/streams",
        query: { lax: "true" },
        empty: NO_STREAMS,
        // Legacy reads failed responses as stream results (TypeError, no error state).
        states: ["loading", "empty"],
      },
    ],
    "#search-all-tab",
    "#search-stream-tab",
  ),
  {
    name: "search-stream-compact",
    url: "/",
    steps: async (page) => {
      await click(page, "#search-all-tab");
      await click(page, "#search-stream-tab");
      await page.locator("#stream-layout").selectOption("compact");
      await settle(page);
    },
  },
  {
    name: "featured-streams",
    url: "/",
    viewport: WIDE_VIEWPORT,
    data: [
      {
        pathname: "/api/streams",
        query: { lax: "false" },
        empty: NO_STREAMS,
        // Legacy reads failed responses as stream results (TypeError, no error state).
        states: ["loading", "empty"],
      },
    ],
  },
  ...Object.keys(CHARACTER_DATA).map((characterTab) =>
    tab(
      `character-${characterTab}`,
      CHARACTER,
      dataOf(CHARACTER_DATA, characterTab),
      `#player-stats-${characterTab}-tab`,
    ),
  ),
  ...Object.keys(CLAN_GROUP_DATA).map((groupTab) =>
    tab(
      `group-clan-${groupTab}`,
      CLAN_GROUP,
      dataOf(CLAN_GROUP_DATA, groupTab),
      `#group-${groupTab}-tab`,
    ),
  ),
  {
    name: "group-character",
    url: CHARACTER_GROUP,
    data: [ENTITIES],
  },
  tab(
    "group-character-links",
    CHARACTER_GROUP,
    [
      { pathname: "/api/characters", empty: [] },
      // The recorded links are already empty; legacy throws a TypeError on their errors.
      { pathname: "/api/character-links", empty: [], states: LOADING_ONLY },
    ],
    "#group-links-tab",
  ),
  {
    name: "group-account",
    url: "/group?accountId=1",
    data: [ENTITIES],
  },
  {
    name: "group-pro-player",
    url: "/group?proPlayerId=1",
    data: [ENTITIES],
  },
  {
    name: "versus",
    url: "/versus?clan1=1&clan2=2",
    data: [
      {
        pathname: "/api/versus/common",
        empty: {
          teamsGroup1: [],
          clansGroup1: [],
          teamsGroup2: [],
          clansGroup2: [],
          summary: { matches: 0, wins: 0, losses: 0 },
          matches: EMPTY_PAGE,
        },
      },
    ],
  },
  // A team vs a clan with a match type: the team table, the main team rows.
  {
    name: "versus-team",
    url: "/versus?team1=201-0-1-1.1200.4&clan2=2&matchType=_1V1",
  },
  tab(
    "team-history-history",
    TEAM_HISTORY,
    [TEAM_HISTORIES],
    "#team-mmr-history-tab",
  ),
  tab(
    "team-history-teams",
    TEAM_HISTORY,
    [{ pathname: "/api/teams", query: { seasonMin: "1" }, empty: [] }],
    "#team-mmr-teams-tab",
  ),
  {
    name: "buffer-teams",
    url: LADDER,
    steps: async (page) => {
      await addToBuffer(page, "#ladder .team-buffer-toggle", 2);
      await click(page, "#team-buffer-collapse");
    },
  },
  {
    name: "buffer-tools",
    url: LADDER,
    steps: async (page) => {
      await addToBuffer(page, "#ladder .team-buffer-toggle", 1);
      await click(page, "#team-buffer-tools");
    },
  },
  {
    name: "buffer-copy",
    url: LADDER,
    steps: async (page) => {
      await addToBuffer(page, "#ladder .team-buffer-toggle", 1);
      await click(page, "#team-buffer-copy");
    },
  },
  {
    name: "buffer-versus",
    url: LADDER,
    steps: async (page) => {
      await addToBuffer(page, "#ladder .team-buffer-toggle", 1);
      await click(page, "#search-all-tab");
      await click(page, "#search-clan-tab");
      await submit(page, "#form-search-clan");
      await addToBuffer(page, "#search-result-clan .team-buffer-toggle", 2);
      await click(page, "#team-buffer-collapse");
      await page
        .locator("#team-buffer-clans .buffer-group")
        .nth(1)
        .selectOption("2");
      await settle(page);
    },
  },
  {
    name: "buffer-team-history",
    url: TEAM_HISTORY,
    steps: async (page) => {
      await click(page, "#team-mmr-teams-tab");
      await addToBuffer(page, "#team-mmr-teams .team-buffer-toggle", 1);
      await click(page, "#team-buffer-collapse");
    },
  },
  ...["about", "contacts", "privacy-policy", "terms-of-service"].map(
    (page) => ({
      name: page,
      url: `/${page}`,
    }),
  ),
];
