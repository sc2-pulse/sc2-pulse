// @vitest-environment node
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { AppProviders, type AppContext } from "../../app/AppProviders";
import { ISLANDS } from "../../app/islands";
import { createAppQueryClient } from "../../app/queryClient";
import { createApiClient } from "../../core/api/client";
import { createMyAccount } from "../../core/auth/myAccount";
import { createEntityBuffer } from "../../core/buffer/entityBuffer";
import { LOADING_STATUS, SOCIAL_MEDIA } from "../../core/domain/enums";
import {
  seasonStateQuery,
  type LadderSeasonState,
} from "../../core/queries/seasonState";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import type { LadderDistinctCharacter } from "../../core/queries/characters";
import type { Clan } from "../../core/queries/clans";
import { SortParameter } from "../../core/domain/sortParameter";
import { SORTING_ORDER } from "../../core/domain/enums";
import type { CharacterSearchController } from "../../features/character-search";
import type { ClanSearchController } from "../../features/clan";
import type {
  FollowingLadderController,
  LadderController,
} from "../../features/ladder";
import type { OnlineController } from "../../features/online";
import { createPersonalController } from "../../features/personal";
import type { ReportsController } from "../../features/reports";
import type { RevealController } from "../../features/reveal";
import type { StatsController } from "../../features/stats";
import type { TeamSearchController } from "../../features/team";
import { createTeamMmrController } from "../../features/team-mmr";
import {
  createCharacterController,
  type CharacterController,
  type CharacterState,
} from "../../features/character";
import type { VodSearchController } from "../../features/vod";
import type { GroupController, GroupState } from "../../features/group";
import type { VersusController, VersusState } from "../../features/versus";
import { groupIds } from "../../core/domain/group";
import type { LadderTeam } from "../../core/queries/teams";
import type { LadderMatch } from "../../core/queries/matches";
import { seasonsQuery } from "../../core/queries/seasons";
import {
  activityQuery,
  leagueStatsQuery,
  playerBaseQuery,
  tierThresholdsQuery,
  type LadderFilter,
} from "../../core/queries/stats";
import { renderOnServer } from "./renderOnServer";
import { testRuntimeConfig } from "../../core/config/testing/runtimeConfig";

const SHOWN_PERIOD = { to: 1578009600000, period: "WEEK" } as const;
const SEASON_STATES: LadderSeasonState[] = [
  {
    season: {
      battlenetId: 1,
      end: "2020-02-01",
      id: 1,
      region: "EU",
      start: "2020-01-01",
      year: 2020,
      number: 1,
    },
    seasonState: {
      periodStart: "2020-01-02T00:00:00Z",
      playerCount: 10,
      gamesPlayed: 20,
      seasonId: 1,
      totalGamesPlayed: 30,
    },
  },
];

const STATS_FILTER: LadderFilter = {
  season: 1,
  queue: "LOTV_1V1",
  teamType: "ARRANGED",
  regions: ["EU"],
  leagues: ["GOLD"],
};
const SEASON = SEASON_STATES[0]?.season;
const SEARCH_CHARACTER: LadderDistinctCharacter = {
  leagueMax: 6,
  ratingMax: 7000,
  totalGamesPlayed: 100,
  currentStats: { rating: 6900, gamesPlayed: 10 },
  previousStats: {},
  members: {
    character: {
      id: 1,
      accountId: 1,
      battlenetId: 1,
      realm: 1,
      region: "EU",
      name: "Serral#123",
    },
    account: { id: 1, partition: "GLOBAL", battleTag: "Serral#456" },
    raceGames: { ZERG: 10 },
  },
};

const SEARCH_CLAN: Clan = {
  id: 1,
  tag: "AURA",
  region: "EU",
  name: "Aura",
  members: 20,
  activeMembers: 10,
  avgRating: 4000,
  avgLeagueType: 4,
  games: 600,
};

const SEARCH_TEAM: LadderTeam = {
  id: 1,
  rating: 1250,
  wins: 30,
  losses: 10,
  ties: 0,
  divisionId: 1,
  league: { type: 0, queueType: 201, teamType: 0 },
  legacyId: "1.1.1",
  queueType: 201,
  teamType: 0,
  primaryDataUpdated: "2020-01-01T00:00:00Z",
  region: "EU",
  season: 1,
  lastPlayed: "2020-01-01T00:00:00Z",
  members: [SEARCH_CHARACTER.members],
};

const VOD_MATCH: LadderMatch = {
  map: { id: 1, name: "Amber Basin LE" },
  match: {
    date: "2020-01-01T00:00:00Z",
    discriminator: "1",
    duration: 600,
    mapId: 1,
    region: "EU",
    type: "_1V1",
    updated: "2020-01-01T00:00:00Z",
  },
  participants: [
    {
      participant: { decision: "WIN", matchId: 1, playerCharacterId: 1 },
      team: SEARCH_TEAM,
      teamState: {
        league: { type: 0, queueType: 201, teamType: 0 },
        tier: 0,
        teamState: {
          dateTime: "2020-01-01T00:00:00Z",
          games: 40,
          wins: 30,
          rating: 1240,
          teamId: 1,
        },
      },
      twitchVodUrl: "https://www.twitch.tv/videos/1?t=100s",
      subOnlyTwitchVod: false,
    },
    {
      participant: { decision: "LOSS", matchId: 1, playerCharacterId: 2 },
    },
  ],
};

function context(shown: typeof SHOWN_PERIOD | null): AppContext {
  const queryClient = createAppQueryClient();
  const api = createApiClient({
    contextPath: "",
    applicationVersion: "1",
    getCsrfToken: () => undefined,
    fetch: () => Promise.reject(new Error("no requests on the server")),
  });
  queryClient.setQueryData(
    seasonStateQuery(api, SHOWN_PERIOD.to, SHOWN_PERIOD.period).queryKey,
    SEASON_STATES,
  );
  if (SEASON !== undefined)
    queryClient.setQueryData(seasonsQuery(api, "1").queryKey, [
      { ...SEASON, pulseSeasonId: 1 },
    ]);
  queryClient.setQueryData(
    playerBaseQuery(api, STATS_FILTER.queue, STATS_FILTER.teamType).queryKey,
    [],
  );
  queryClient.setQueryData(activityQuery(api, STATS_FILTER).queryKey, {
    "1": { regionTeamCount: { EU: 5 }, regionGamesPlayed: { EU: 10 } },
  });
  queryClient.setQueryData(leagueStatsQuery(api, STATS_FILTER).queryKey, []);
  queryClient.setQueryData(tierThresholdsQuery(api, STATS_FILTER).queryKey, {
    EU: { "2": { "0": [1, 2] } },
  });
  // Both stream islands, whatever their filters.
  queryClient.setQueryDefaults(["streams"], {
    initialData: {
      result: {
        streams: [
          {
            stream: {
              id: "1",
              service: "TWITCH",
              title: "Ladder grind",
              userName: "streamer",
              viewerCount: 10,
            },
          },
        ],
        errors: [],
      },
      loadedAt: 1578009600000,
    },
  });
  // Stats render only once shown; shown in every context.
  const stats: StatsController = {
    showParams: () => Promise.resolve(),
    getShown: () => ({ filter: STATS_FILTER, shownAt: 1578009600000 }),
    subscribe: () => () => undefined,
  };
  const online: OnlineController = {
    showUrl: () => Promise.resolve(),
    showForm: () => Promise.resolve(),
    getShown: () => shown,
    subscribe: () => () => undefined,
  };
  const characterSearch: CharacterSearchController = {
    showParams: () => Promise.resolve(),
    getShown: () => ({ name: "Serral", characters: [SEARCH_CHARACTER] }),
    subscribe: () => () => undefined,
  };
  const clanSearch: ClanSearchController = {
    show: () => Promise.resolve(),
    showUrl: () => Promise.resolve(),
    getShown: () => ({
      params: {
        formParams: "region=EU",
        sort: new SortParameter("activeMembers", SORTING_ORDER.DESC),
        cursor: null,
      },
      clans: [SEARCH_CLAN],
      pages: {
        navigation: { after: "token" },
        meta: { page: 1, pageDiff: 1, isLastPage: false },
      },
    }),
    subscribe: () => () => undefined,
  };
  const teamSearch: TeamSearchController = {
    showUrl: () => Promise.resolve(),
    showForm: () => Promise.resolve(),
    getShown: () => ({
      params: {
        queue: "LOTV_1V1",
        league: "BRONZE",
        race: null,
        region: null,
        ratingMin: null,
        ratingMax: null,
        winsMin: null,
        winsMax: null,
      },
      teams: [SEARCH_TEAM],
      loadedAt: Date.parse("2020-01-02T00:00:00Z"),
    }),
    subscribe: () => () => undefined,
  };
  const vodSearch: VodSearchController = {
    show: () => Promise.resolve(),
    showMore: () => Promise.resolve(),
    getShown: () => ({
      params: {
        race: null,
        raceVersus: null,
        ratingMin: null,
        ratingMax: null,
        durationMin: null,
        durationMax: null,
        mapId: null,
        includeSubOnly: false,
      },
      matches: [VOD_MATCH],
      next: "token",
    }),
    subscribe: () => () => undefined,
  };
  const ladder: LadderController = {
    showUrl: () => Promise.resolve(),
    showForm: () => Promise.resolve(),
    showPage: () => Promise.resolve(),
    getShown: () => ({
      params: { filter: STATS_FILTER, cursor: {}, sort: "-rating" },
      teams: [SEARCH_TEAM],
      navigation: { before: null, after: "token" },
      meta: { page: 1, pageDiff: 1, isLastPage: false },
      loadedAt: Date.parse("2020-01-02T00:00:00Z"),
    }),
    getFormFilter: () => STATS_FILTER,
    subscribe: () => () => undefined,
  };
  const followingLadder: FollowingLadderController = {
    showUrl: () => Promise.resolve(),
    showForm: () => Promise.resolve(),
    getShown: () => ({
      filter: STATS_FILTER,
      teams: [SEARCH_TEAM],
      loadedAt: Date.parse("2020-01-02T00:00:00Z"),
    }),
    getFormFilter: () => STATS_FILTER,
    subscribe: () => () => undefined,
  };
  const settings = new SettingsStore(new MemoryStorage());
  // Nothing shown: the page loads its teams in the browser.
  const teamMmr = createTeamMmrController({
    queryClient,
    client: api,
    settings,
    applicationVersion: "1",
    now: () => 0,
    loadPatches: () => Promise.resolve([]),
  });
  // Signed in in the browser only: the server renders signed out.
  const account = createMyAccount(api, null);
  // The search result's character is shown.
  const characterController = createCharacterController({
    queryClient,
    client: api,
    account,
    settings,
    applicationVersion: "1",
    now: () => 0,
    loadPatches: () => Promise.resolve([]),
    onEvidenceVotes: () => undefined,
  });
  const characterState: CharacterState = {
    ...characterController.getState(),
    shown: { character: SEARCH_CHARACTER, openId: 1, loadedAt: 0 },
  };
  const character: CharacterController = {
    ...characterController,
    getState: () => characterState,
  };
  // The search result's clan is shown.
  const groupState: GroupState = {
    shown: {
      ids: groupIds({ clanId: [SEARCH_CLAN.id ?? 0] }),
      entities: { characters: [SEARCH_CHARACTER], clans: [SEARCH_CLAN] },
      openId: 1,
    },
  };
  const group: GroupController = {
    open: () => Promise.resolve(),
    showUrl: () => Promise.resolve(),
    getState: () => groupState,
    subscribe: () => () => undefined,
    title: () => "[AURA]",
    loadClanHistory: () => Promise.resolve({ items: [], after: null }),
  };
  // The search result's clan vs its team.
  const versusState: VersusState = {
    shown: {
      params: {
        clan1: [SEARCH_CLAN.id ?? 0],
        team1: [],
        clan2: [],
        team2: ["201-0-2-1.1.1"],
        matchType: [],
      },
      versus: {
        clansGroup1: [SEARCH_CLAN],
        teamsGroup1: [],
        clansGroup2: [],
        teamsGroup2: [SEARCH_TEAM],
        summary: { matches: 1, wins: 0, losses: 1 },
        matches: { navigation: {}, result: [VOD_MATCH] },
      },
      matches: [VOD_MATCH],
      more: false,
      loadedAt: 0,
    },
  };
  const versus: VersusController = {
    open: () => Promise.resolve(),
    showUrl: () => Promise.resolve(),
    changeMatchType: () => Promise.resolve(),
    loadMoreMatches: () => Promise.resolve(),
    getState: () => versusState,
    subscribe: () => () => undefined,
    title: () => "[AURA] VS 1V1",
  };
  // A report of the search result's character.
  const reports: ReportsController = {
    getState: () => ({
      reports: [
        {
          member: SEARCH_CHARACTER.members,
          report: {
            id: 1,
            playerCharacterId: 1,
            type: "CHEATER",
            status: null,
            restrictions: false,
            archived: false,
            statusChangeDateTime: "2020-01-01T00:00:00Z",
          },
          evidence: [
            {
              evidence: {
                id: 1,
                playerCharacterReportId: 1,
                description: "Map hack",
                archived: false,
                created: "2020-01-01T00:00:00Z",
                statusChangeDateTime: "2020-01-01T00:00:00Z",
              },
              votes: [],
            },
          ],
        },
      ],
    }),
    subscribe: () => () => undefined,
    start: () => Promise.resolve(),
    load: () => Promise.resolve(),
    vote: () => Promise.resolve(),
    updateEvidenceVotes: () => undefined,
    report: () => Promise.resolve(),
  };
  // The revealed search result's character: its player picked, the blame.
  const reveal: RevealController = {
    getState: () => ({
      openId: 1,
      character: { characterId: 1, accountId: 1, proPlayerId: 1 },
      players: [{ id: 1, nickname: "Serral", country: "FI" }],
      player: { search: "Serral 🇫🇮", selected: 1, shown: false },
      blame: { author: "staff#1", created: "2020-01-01T00:00:00Z" },
      revealers: [{ id: 2, partition: "GLOBAL", battleTag: "staff#1" }],
      logEntities: { accounts: new Map(), proPlayers: new Map() },
      editor: {
        open: true,
        status: LOADING_STATUS.NONE,
        draft: {
          id: "1",
          version: "1",
          nickname: "Serral",
          name: "",
          birthday: "",
          earnings: "",
          country: { search: "Finland", selected: "FI", shown: false },
          links: [{ key: 0, url: "https://www.twitch.tv/serral" }],
          nextLinkKey: 1,
        },
      },
    }),
    subscribe: () => () => undefined,
    open: () => undefined,
    searchPlayer: () => undefined,
    pickPlayer: () => undefined,
    movePlayer: () => undefined,
    submit: () => Promise.resolve(),
    importProfile: () => Promise.resolve(),
    editPlayer: () => Promise.resolve(),
    newPlayer: () => undefined,
    toggleEditor: () => undefined,
    updateDraft: () => undefined,
    savePlayer: () => Promise.resolve(),
    loadLogPage: () => Promise.resolve({ items: [], after: null }),
  };
  return {
    config: testRuntimeConfig({
      streamServices: [SOCIAL_MEDIA.TWITCH],
      playerComplaintPolicyLink: "https://localhost/policy",
    }),
    settings,
    queryClient,
    api,
    account,
    personal: createPersonalController(api, account, { oauthError: false }),
    reports,
    reveal,
    buffer: createEntityBuffer(() => 0),
    character,
    characterSearch,
    clanSearch,
    followingLadder,
    group,
    versus,
    ladder,
    online,
    stats,
    teamSearch,
    teamMmr,
    vodSearch,
  };
}

function render(island: (context: AppContext) => ReactNode, ctx: AppContext) {
  return renderOnServer(
    <AppProviders context={ctx}>{island(ctx)}</AppProviders>,
  );
}

describe("island SSR smoke", () => {
  it.each(Object.entries(ISLANDS).filter(([name]) => name !== "team-buffer"))(
    "renders %s on the server",
    (_, island) => {
      expect(render(island, context(null))).not.toBe("");
    },
  );

  it("renders the entity buffer empty on the server (page memory)", () => {
    const ctx = context(null);
    ctx.buffer.toggleTeam(SEARCH_TEAM);
    expect(render(ISLANDS["team-buffer"] ?? (() => "missing"), ctx)).toBe("");
  });

  it("renders the online charts on the server", () => {
    expect(
      render(ISLANDS["online"] ?? (() => null), context(SHOWN_PERIOD)),
    ).toContain('id="online-players-chart"');
  });

  it("renders the stats charts and tier ranges on the server", () => {
    const ctx = context(null);
    expect(render(ISLANDS["stats-global"] ?? (() => null), ctx)).toContain(
      'id="team-count-global-chart"',
    );
    expect(render(ISLANDS["stats-tier"] ?? (() => null), ctx)).toContain("1-2");
  });

  it("renders the character search result on the server", () => {
    expect(
      render(ISLANDS["character-search"] ?? (() => null), context(null)),
    ).toContain("Serral#456");
  });

  it("renders the character view on the server", () => {
    const ctx = context(null);
    expect(render(ISLANDS["character-title"] ?? (() => null), ctx)).toContain(
      "Serral",
    );
    expect(render(ISLANDS["character-footer"] ?? (() => null), ctx)).toContain(
      "?type=group&amp;m=1&amp;accountId=",
    );
  });

  it("renders the group view on the server", () => {
    const ctx = context(null);
    expect(render(ISLANDS["group-title"] ?? (() => null), ctx)).toContain(
      "[AURA] Aura(+1)",
    );
    expect(render(ISLANDS["group-group"] ?? (() => null), ctx)).toContain(
      "Serral",
    );
  });

  it("renders the versus view on the server", () => {
    const html = render(ISLANDS["versus"] ?? (() => null), context(null));
    expect(html).toContain("Aura");
    expect(html).toContain("Amber Basin LE");
  });

  it("renders the clan search result on the server", () => {
    const html = render(ISLANDS["clan-search"] ?? (() => null), context(null));
    expect(html).toContain("AURA");
    expect(html).toContain("Clan search navigation top");
  });

  it("renders the team search result on the server", () => {
    const html = render(ISLANDS["team-search"] ?? (() => null), context(null));
    expect(html).toContain("Serral");
    expect(html).toContain("1 day");
  });

  it("renders the ladder and the following ladder on the server", () => {
    for (const name of ["ladder", "following-ladder"])
      expect(render(ISLANDS[name] ?? (() => null), context(null))).toContain(
        "Serral",
      );
  });

  it("renders the reports and the report form on the server", () => {
    const ctx = context(null);
    expect(
      render(ISLANDS["all-character-reports"] ?? (() => null), ctx),
    ).toContain("Map hack");
    expect(
      render(ISLANDS["report-character-form"] ?? (() => null), ctx),
    ).toContain("https://localhost/policy");
  });

  it("renders the reveal view on the server", () => {
    const html = render(ISLANDS["reveal"] ?? (() => null), context(null));
    expect(html).toContain("Revealed by staff#1");
    expect(html).toContain("https://www.twitch.tv/serral");
    expect(html).toContain("Unlink");
  });

  it("renders the streams on the server", () => {
    const ctx = context(null);
    for (const name of ["stream-search", "featured-streams"])
      expect(render(ISLANDS[name] ?? (() => null), ctx)).toContain(
        "Ladder grind",
      );
  });
});
