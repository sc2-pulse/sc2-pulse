// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import java.util.Optional;

/**
 * The views of the React app shell (frontend migration plan §11.2, §11.4):
 * what a route shows, with its static title and description (the legacy
 * {@code data-view-title}/{@code data-view-description} texts). Ids are the
 * frontend's section, tab and overlay pane ids. Exported to the frontend's
 * server constants snapshot ({@code appViews}): both render the same texts.
 * Views with data (ladder, character, group, …) build their texts from it
 * ({@code AppHeadTexts}); these are their texts without data.
 */
public enum AppView
{

    HOME("stats", "Stats", Text.STATS),
    LADDER("ladder-top", "MMR Ladder", Text.STATS),
    STATS_GLOBAL("stats-global", "Global statistics", Text.STATS),
    STATS_RACE("stats-race", "Race distribution", Text.STATS),
    STATS_MATCH_UP("stats-match-up", "Match-up statistics", Text.STATS),
    STATS_LEAGUE("stats-league", "League distribution", Text.STATS),
    STATS_REGION("stats-region", "Region distribution", Text.STATS),
    STATS_TIER("stats-tier", "Tier MMR ranges", Text.STATS),
    ONLINE
    (
        "online",
        "Online",
        "Steam-like ranked ladder online statistics divided by region."
            + " Hourly player count and games played numbers. Day, Week,"
            + " Month periods."
    ),
    SEARCH_PLAYERS
    (
        "search",
        "Player search",
        "Find a StarCraft2 player by name, professional nickname, BattleTag,"
            + " or profile link. Info includes: full profile, best race, best"
            + " MMR, games played, BattleTag."
    ),
    SEARCH_CLANS
    (
        "search-clan",
        "Clan search",
        "Find StarCraft2 clan by tag, average MMR, games played, or member"
            + " count. Info includes: member count, active member count, avg"
            + " MMR, games played, avg league."
    ),
    SEARCH_TEAMS
    (
        "search-team",
        "Team search",
        "Find recent teams by league, race, MMR, and wins."
    ),
    SEARCH_STREAMS
    (
        "search-stream",
        "Stream search",
        "Find live streams enhanced with ranked ladder data."
    ),
    SEARCH_VODS
    (
        "search-vod",
        "VOD search",
        "Find twitch VODs by matchup, rating, and match duration"
    ),
    PERSONAL
    (
        "personal",
        "Personal",
        "Log in with your BattleNet account and get an easy access to your"
            + " personal data. See your statistics, follow favorite players,"
            + " create a personal ladder."
    ),
    PERSONAL_CHARACTERS("personal-characters", "Personal characters", null),
    PERSONAL_LADDER("personal-following", "Personal ladder", null),
    PERSONAL_FOLLOWING("personal-following-characters", "Following", null),
    PERSONAL_REPORTS("all-character-reports", "All player reports", null),
    PERSONAL_ACCOUNT("personal-account", "Personal account", null),
    SETTINGS
    (
        "settings",
        "Settings",
        "Tailor viewing experience to your liking"
    ),
    CHARACTER_MMR("player-stats-mmr", "MMR history", null),
    CHARACTER_TEAMS("player-stats-history", "Teams", null),
    CHARACTER_CHARACTERS("player-stats-characters", "Linked characters", null),
    CHARACTER_MATCHES("player-stats-matches", "Matches", null),
    CHARACTER_LINKS("player-stats-player", "Player info", null),
    GROUP_GROUP("group-group", "Group", Text.GROUP),
    GROUP_TEAMS("group-teams", "Teams", Text.GROUP),
    GROUP_CHARACTERS("group-characters", "Characters", Text.GROUP),
    GROUP_MATCHES("group-matches", "Matches", Text.GROUP),
    GROUP_CLAN_HISTORY("group-clan", "Clan history", Text.GROUP),
    GROUP_LINKS("group-links", "Links", Text.GROUP),
    VERSUS("versus", "Versus", "Head-to-head matches of clans and teams."),
    TEAM_HISTORY("team-mmr-history", "MMR history", Text.TEAM_HISTORY),
    TEAM_HISTORY_TEAMS
    (
        "team-mmr-teams",
        "MMR history - teams",
        Text.TEAM_HISTORY
    ),
    NOT_FOUND("not-found", "404 - Not Found", "Such page does not exist");

    /** Texts shared by several views. */
    private static final class Text
    {
        private static final String STATS =
            "Comprehensive ladder statistics for StarCraft2. Online population,"
                + " mmr ranking, race/league/region distribution, tier mmr"
                + " ranges, match history, pro player unmasking and earnings.";
        private static final String GROUP =
            "Characters, teams, matches, clan history and links of a group.";
        private static final String TEAM_HISTORY =
            "Complete MMR history for any team.";
    }

    private final String id;
    private final String title;
    private final String description;

    AppView(String id, String title, String description)
    {
        this.id = id;
        this.title = title;
        this.description = description;
    }

    /**
     * @return the frontend's pane id of the view
     */
    public String getId()
    {
        return id;
    }

    /**
     * @return the title without the site name
     */
    public String getTitle()
    {
        return title;
    }

    /**
     * @return the description; the title if the view has none
     */
    public String getDescription()
    {
        return description != null ? description : title;
    }

    public static Optional<AppView> fromId(String id)
    {
        for(AppView view : values())
            if(view.getId().equals(id)) return Optional.of(view);
        return Optional.empty();
    }

}
