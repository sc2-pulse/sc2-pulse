// Copyright (C) 2020-2025 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.filter;

import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderSearchDAO;
import com.nephest.battlenet.sc2.model.navigation.NavigationDirection;
import com.nephest.battlenet.sc2.web.route.AppRoute;
import com.nephest.battlenet.sc2.web.route.AppRouteUrls;
import com.nephest.battlenet.sc2.web.route.UrlQuery;
import com.nephest.battlenet.sc2.web.service.StringService;
import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.springframework.core.convert.ConversionService;
import org.springframework.data.domain.Sort;

/**
 * Redirects legacy app URLs ({@code /?type=…}) permanently to their app route
 * (frontend migration plan §11.1): old parameter names converted, the
 * route's parameters normalized ({@link AppRoute#normalize(UrlQuery)}), the
 * legacy {@code type} and {@code m} left out, in one redirect. Browsers keep
 * the fragment, which the app maps to the legacy tab's route. An unknown
 * {@code type} is a 404, so is any {@code type} but {@code team-mmr} on the
 * team history page.
 */
public class HtmlUrlParameterRedirectFilter
implements Filter
{

    public static final String MARKER_PARAMETER_NAME = "type";
    /** Parameters of legacy URLs only: the view type and the modal flag. */
    private static final Set<String> LEGACY_PARAMETERS =
        Set.of(MARKER_PARAMETER_NAME, "m");
    private static final Pattern CHARACTER_ID = Pattern.compile("^\\d{1,18}$");

    private record LegacyRoute(String path, AppRoute route) {}

    private static final String TEAM_HISTORY_PATH = "/team/history";
    private static final String TEAM_HISTORY_TYPE = "team-mmr";

    private static final Map<String, LegacyRoute> LEGACY_ROUTES = Map.of
    (
        "ladder", new LegacyRoute("/ladder", AppRoute.LADDER),
        "following-ladder",
        new LegacyRoute("/personal/ladder", AppRoute.LADDER_FILTER),
        "search", new LegacyRoute("/search/players", AppRoute.PLAYERS),
        "clan-search", new LegacyRoute("/search/clans", AppRoute.CLANS),
        "team-search", new LegacyRoute("/search/teams", AppRoute.TEAMS),
        "vod-search", new LegacyRoute("/search/vods", AppRoute.VODS),
        "online", new LegacyRoute("/stats/online", AppRoute.ONLINE),
        "versus", new LegacyRoute("/versus", AppRoute.VERSUS),
        "group", new LegacyRoute("/group", AppRoute.GROUP),
        TEAM_HISTORY_TYPE,
        new LegacyRoute(TEAM_HISTORY_PATH, AppRoute.TEAM_HISTORY)
    );
    private final Map<String, Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>>> parameterOverrides;

    public HtmlUrlParameterRedirectFilter
    (
        StringService stringService,
        ConversionService conversionService
    )
    {
        Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>>
            ladderOverrides = createLadderOverrides
            (
                stringService,
                conversionService
            );
        parameterOverrides = Map.of
        (
            "ladder",
            ladderOverrides,

            "following-ladder",
            ladderOverrides,

            "clan-search",
            createClanOverrides(stringService, conversionService),

            "vod-search",
            createVodOverrides(),

            "team-mmr",
            createTeamMmrHistoryOverrides()
        );
    }

    private static String getLastValue(String[] vals)
    {
        return vals == null || vals.length == 0 ? null : vals[vals.length - 1];
    }

    private static Map.Entry<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> overrideName
    (
        String name,
        String newName
    )
    {
        return Map.entry
        (
            name,
            params->newName != null ? Map.entry(newName, params.get(name)) : null
        );
    }

    private static Sort.Direction[] convertCountValuesToSortDirectionValues
    (
        String [] countValues
    )
    {
        if(countValues == null) return null;
        if(countValues.length == 0) return new Sort.Direction[0];

        return Arrays.stream(countValues)
            .filter(Objects::nonNull)
            .map(Integer::parseInt)
            .map(intVal->intVal > 0 ? Sort.Direction.DESC : Sort.Direction.ASC)
            .toArray(Sort.Direction[]::new);
    }

    private static <T extends Enum<T>> Stream<Map.Entry<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>>> convertEnumBooleanParameters
    (
        Class<T> enumm,
        Function<String, String> nameFunction,
        String convertedName,
        ConversionService conversionService
    )
    {
        return Arrays.stream(enumm.getEnumConstants())
            .map(e->{
                String name = nameFunction.apply(e.name());
                return Map.entry(
                    name,
                    params->Arrays.stream(params.get(name))
                        .anyMatch(p->p != null && p.equals("true"))
                            ? Map.entry(convertedName,
                                new String[]{conversionService.convert(e, String.class)})
                            : null
                );
            });
    }

    private static Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> createLadderOverrides
    (
        StringService stringService,
        ConversionService conversionService
    )
    {
        Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> overrides =
        new HashMap<>(Map.ofEntries(
            overrideName("idAnchor", null),
            Map.entry
            (
                "ratingAnchor",
                params->overrideLadderCursor(params, stringService)
            ),
            overrideName("page", null),
            Map.entry("count", params->Map.entry(
                "sort",
                Arrays.stream(convertCountValuesToSortDirectionValues(params.get("count")))
                    .map(direction->Sort.by(direction, "rating"))
                    .map(sort->conversionService.convert(sort, String.class))
                    .toArray(String[]::new)
            )),
            overrideName("team-type", "teamType")
        ));
        Stream.of
        (
            convertEnumBooleanParameters
            (
                Region.class,
                name->name.substring(0, 2).toLowerCase(),
                "region",
                conversionService
            ),
            convertEnumBooleanParameters
            (
                BaseLeague.LeagueType.class,
                name->name.substring(0, 3).toLowerCase(),
                "league",
                conversionService
            )
        )
            .flatMap(Function.identity())
            .forEach(e->overrides.put(e.getKey(), e.getValue()));
        return Collections.unmodifiableMap(overrides);
    }

    private static Map.Entry<String, String[]> overrideLadderCursor
    (
        Map<String, String[]> params,
        StringService stringService
    )
    {
        String ratingAnchor = getLastValue(params.get("ratingAnchor"));
        String idAnchor = getLastValue(params.get("idAnchor"));
        String count = getLastValue(params.get("count"));
        if(ratingAnchor == null || idAnchor == null || count == null) return null;

        return Map.entry
        (
            Integer.parseInt(count) > 0
                ? NavigationDirection.FORWARD.getRelativePosition()
                : NavigationDirection.BACKWARD.getRelativePosition(),
            new String[]{stringService.encode(
                LadderSearchDAO.createTeamCursorPosition
                (
                    Long.parseLong(ratingAnchor),
                    Long.parseLong(idAnchor)
                )
            )}
        );
    }

    private static Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> createClanOverrides
    (
        StringService stringService,
        ConversionService conversionService
    )
    {
        return Map.ofEntries
        (
            overrideName("page", null),
            Map.entry("pageDiff", params->overrideClanPageDiff(params, conversionService)),
            overrideName("sortBy", null),
            Map.entry
            (
                "cursorValue",
                params->overrideClanCursor
                (
                    params,
                    stringService,
                    conversionService
                )
            ),
            overrideName("idCursor", null),
            overrideName("minAvgRating", "avgRatingMin"),
            overrideName("maxAvgRating", "avgRatingMax"),
            overrideName("minActiveMembers", "activeMembersMin"),
            overrideName("maxActiveMembers", "activeMembersMax"),
            overrideName("minGamesPerActiveMemberPerDay", "gamesPerActiveMemberPerDayMin"),
            overrideName("maxGamesPerActiveMemberPerDay", "gamesPerActiveMemberPerDayMax")
        );
    }

    private static Map.Entry<String, String[]> overrideClanCursor
    (
        Map<String, String[]> params,
        StringService stringService,
        ConversionService conversionService
    )
    {
        String cursorValue = getLastValue(params.get("cursorValue"));
        String idCursor = getLastValue(params.get("idCursor"));
        String pageDiff = getLastValue(params.get("pageDiff"));
        if(cursorValue == null || idCursor == null || pageDiff == null) return null;

        return Map.entry
        (
            Integer.parseInt(pageDiff) > 0
                ? NavigationDirection.FORWARD.getRelativePosition()
                : NavigationDirection.BACKWARD.getRelativePosition(),
            new String[]{stringService.encode
            (
                Map.of
                (
                    "activeMembersMin", Double.parseDouble(cursorValue),
                    "id", Long.parseLong(idCursor)
                )
            )}
        );
    }

    private static Map.Entry<String, String[]> overrideClanPageDiff
    (
        Map<String, String[]> params,
        ConversionService conversionService
    )
    {
        String[] pageDiffs = params.get("pageDiff");
        if(pageDiffs == null || pageDiffs.length == 0) return null;

        String[] fields = params.get("sortBy");
        Sort.Direction[] orders = convertCountValuesToSortDirectionValues(pageDiffs);
        String defaultField = Arrays.stream(ClanDAO.Cursor.values())
            .filter(ClanDAO.Cursor::isDefault)
            .map(ClanDAO.Cursor::getField)
            .findFirst()
            .orElseThrow();
        return Map.entry
        (
            "sort",
            IntStream.range(0, orders.length)
                .mapToObj(ix->Sort.by
                (
                    orders[ix],
                    fields == null || fields.length == 0
                        ? defaultField
                        : conversionService.convert
                            (
                                fields[Math.min(ix, fields.length - 1)],
                                ClanDAO.Cursor.class
                            ).getField()
                ))
                .map(sort->conversionService.convert(sort, String.class))
                .toArray(String[]::new)
        );
    }

    private static Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> createVodOverrides()
    {
        return Map.ofEntries
        (
            overrideName("minRating", "ratingMin"),
            overrideName("maxRating", "ratingMax"),
            overrideName("minDuration", "durationMin"),
            overrideName("maxDuration", "durationMax"),
            overrideName("versusRace", "raceVersus"),
            overrideName("map", "mapId")
        );
    }

    private static Map<String, Function<Map<String, String[]>, Map.Entry<String, String[]>>> createTeamMmrHistoryOverrides()
    {
        return Map.ofEntries
        (
            overrideName("legacyUid", "teamLegacyUid")
        );
    }

    @Override
    public void doFilter
    (
        ServletRequest servletRequest,
        ServletResponse servletResponse,
        FilterChain filterChain
    )
    throws IOException, ServletException
    {
        HttpServletRequest httpReq = (HttpServletRequest) servletRequest;
        HttpServletResponse httpResp = (HttpServletResponse) servletResponse;

        String type = httpReq.getParameter(MARKER_PARAMETER_NAME);
        if(type == null)
        {
            filterChain.doFilter(servletRequest, servletResponse);
            return;
        }

        String location = getRedirectLocation(type, httpReq);
        if(location == null)
        {
            httpResp.sendError(HttpServletResponse.SC_NOT_FOUND);
            return;
        }

        httpResp.setHeader("Location", httpReq.getContextPath() + location);
        httpResp.setStatus(HttpServletResponse.SC_MOVED_PERMANENTLY);
        httpResp.flushBuffer();
    }

    /**
     * @return the route of a legacy URL, with its parameters normalized;
     * null if there is none
     */
    private String getRedirectLocation(String type, HttpServletRequest httpReq)
    {
        String path = httpReq.getRequestURI()
            .substring(httpReq.getContextPath().length());
        // legacy team history links only ever had their own type
        if(path.equals(TEAM_HISTORY_PATH) && !type.equals(TEAM_HISTORY_TYPE))
            return null;

        UrlQuery query = convertParameters(type, httpReq.getParameterMap())
            .filter(name->!LEGACY_PARAMETERS.contains(name));
        if(type.equals("character")) return getCharacterLocation(query);
        if(type.equals("modal")) return "/";

        LegacyRoute route = LEGACY_ROUTES.get(type);
        if(route == null) return null;

        return route.route().normalize(query).withPath(route.path());
    }

    /**
     * {@code /character/{id}}; null for an invalid id: there is no route to
     * pass it to.
     */
    private static String getCharacterLocation(UrlQuery query)
    {
        List<String> ids = query.getAll("id");
        if(ids.size() != 1 || !CHARACTER_ID.matcher(ids.get(0)).matches())
            return null;

        return query.filter(name->!name.equals("id"))
            .withPath(AppRouteUrls.CHARACTER_PATH + Long.parseLong(ids.get(0)));
    }

    /**
     * @return the parameters with old names and formats converted (legacy
     * URLs older than the {@code type} links)
     */
    private UrlQuery convertParameters
    (
        String type,
        Map<String, String[]> params
    )
    {
        var typeParameterOverrides =
            parameterOverrides.getOrDefault(type, Map.of());
        UrlQuery.Builder builder = new UrlQuery.Builder();
        for(Map.Entry<String, String[]> param : params.entrySet())
        {
            var override = typeParameterOverrides.get(param.getKey());
            Map.Entry<String, String[]> newParam =
                override != null ? override.apply(params) : param;
            if(newParam == null) continue;

            builder.addAll(newParam.getKey(), newParam.getValue());
        }
        return builder.build();
    }

}
