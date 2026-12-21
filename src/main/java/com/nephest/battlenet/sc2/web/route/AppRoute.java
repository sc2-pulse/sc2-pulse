// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import java.util.List;
import java.util.Optional;
import java.util.function.UnaryOperator;

/**
 * The React app's routes that have URL parameters, with their canonical form
 * (frontend migration plan §11.1, decision log 2026-12-21). The parameter
 * lists are exported to the frontend's server constants snapshot
 * ({@code appRouteParameters}), where tests compare them with the routes'
 * schemas.
 */
public enum AppRoute
{

    /** {@code /ladder}, {@code /ladder/ladder}. */
    LADDER
    (
        "ladder",
        List.of
        (
            "season", "queue", "teamType", "region", "league",
            "before", "after", "sort"
        ),
        AppRouteRules::ladder
    ),
    /**
     * The ladder's stats tabs ({@code /ladder/<tab>}), {@code /stats/match-up}
     * and the following ladder ({@code /personal/ladder}).
     */
    LADDER_FILTER
    (
        "ladderFilter",
        AppRouteRules.LADDER_FILTER_PARAMETERS,
        AppRouteRules::ladderFilter
    ),
    /** {@code /search/players}. */
    PLAYERS("players", List.of("name"), AppRouteRules::players),
    /** {@code /search/clans}. */
    CLANS
    (
        "clans",
        List.of
        (
            "activeMembersMin", "activeMembersMax",
            "avgRatingMin", "avgRatingMax",
            "gamesPerActiveMemberPerDayMin", "gamesPerActiveMemberPerDayMax",
            "region", "tagOrName", "before", "after", "sort"
        ),
        AppRouteRules::clans
    ),
    /** {@code /search/teams}. */
    TEAMS
    (
        "teams",
        List.of
        (
            "queue", "league", "region", "race",
            "ratingMin", "ratingMax", "winsMin", "winsMax"
        ),
        AppRouteRules::teams
    ),
    /** {@code /search/vods}. */
    VODS
    (
        "vods",
        List.of
        (
            "race", "raceVersus", "ratingMin", "ratingMax",
            "durationMin", "durationMax", "mapId", "includeSubOnly"
        ),
        AppRouteRules::vods
    ),
    /** {@code /stats/online}. */
    ONLINE("online", List.of("to", "period"), AppRouteRules::online),
    /** {@code /versus}. */
    VERSUS
    (
        "versus",
        List.of("clan1", "team1", "clan2", "team2", "matchType"),
        AppRouteRules::versus
    ),
    /** {@code /group[/<tab>]}. */
    GROUP
    (
        "group",
        List.of
        (
            "characterId", "clanId", "proPlayerId", "accountId", "toonHandle"
        ),
        AppRouteRules::group
    ),
    /** {@code /team/history[/<tab>]}. */
    TEAM_HISTORY
    (
        "teamHistory",
        List.of("teamLegacyUid"),
        AppRouteRules::teamHistory
    );

    private final String id;
    private final List<String> parameters;
    private final UnaryOperator<UrlQuery> rules;

    AppRoute(String id, List<String> parameters, UnaryOperator<UrlQuery> rules)
    {
        this.id = id;
        this.parameters = parameters;
        this.rules = rules;
    }

    /**
     * @return the route's id in the frontend's snapshot and shared test cases
     */
    public String getId()
    {
        return id;
    }

    /**
     * @return the route's parameter names, in canonical order
     */
    public List<String> getParameters()
    {
        return parameters;
    }

    /**
     * The route's parameters in canonical form: fixed order, enum names in
     * their API case, defaults left out. Other parameters are left out.
     *
     * @return empty if the frontend rejects the parameters (it shows them in
     * its error dialog)
     */
    public Optional<UrlQuery> canonical(UrlQuery query)
    {
        try
        {
            return Optional.of(rules.apply(query));
        }
        catch(IllegalArgumentException e)
        {
            return Optional.empty();
        }
    }

    /**
     * The query the app shows for {@code query} (frontend
     * {@code normalizedSearch}): the canonical parameters, then the others
     * (ignored by the app) in their order. Unchanged if the parameters are
     * invalid: the app reports them.
     */
    public UrlQuery normalize(UrlQuery query)
    {
        return canonical(query)
            .map(canonical->canonical
                .append(query.filter(name->!parameters.contains(name))))
            .orElse(query);
    }

    public static Optional<AppRoute> fromId(String id)
    {
        for(AppRoute route : values())
            if(route.getId().equals(id)) return Optional.of(route);
        return Optional.empty();
    }

}
