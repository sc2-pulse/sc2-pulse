// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.nephest.battlenet.sc2.web.route.AppRoute;
import com.nephest.battlenet.sc2.web.route.AppView;
import com.nephest.battlenet.sc2.web.route.UrlQuery;
import com.nephest.battlenet.sc2.web.service.frontend.AppPage;
import com.nephest.battlenet.sc2.web.service.frontend.AppPageService;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendAccountDataService;
import io.swagger.v3.oas.annotations.Hidden;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * Serves the React app shell for the app routes (frontend migration plan
 * §11.1) with each view's head tags and status (§11.4). The routes are listed
 * explicitly: any other path is a 404 ({@code TokenErrorController} renders
 * the shell's not-found page for HTML requests).
 */
@Hidden @Controller @HtmlController
public class AppShellController
{

    public static final String VIEW_NAME = "app";

    private static final String CHARACTER = "/character/{id:[0-9]+}";

    private static final Map<String, AppView> STATS_TABS = Map.of
    (
        "activity", AppView.STATS_GLOBAL,
        "race", AppView.STATS_RACE,
        "league", AppView.STATS_LEAGUE,
        "region", AppView.STATS_REGION,
        "tier", AppView.STATS_TIER
    );
    private record SearchTab(AppView view, AppRoute route){}
    private static final Map<String, SearchTab> SEARCH_TABS = Map.of
    (
        "players", new SearchTab(AppView.SEARCH_PLAYERS, AppRoute.PLAYERS),
        "clans", new SearchTab(AppView.SEARCH_CLANS, AppRoute.CLANS),
        "teams", new SearchTab(AppView.SEARCH_TEAMS, AppRoute.TEAMS),
        "vods", new SearchTab(AppView.SEARCH_VODS, AppRoute.VODS)
    );
    private static final Map<String, AppView> PERSONAL_TABS = Map.of
    (
        "characters", AppView.PERSONAL_CHARACTERS,
        "following", AppView.PERSONAL_FOLLOWING,
        "reports", AppView.PERSONAL_REPORTS,
        "account", AppView.PERSONAL_ACCOUNT
    );
    private static final String CHARACTER_DEFAULT_TAB = "mmr";
    private static final Map<String, AppView> CHARACTER_TABS = Map.of
    (
        CHARACTER_DEFAULT_TAB, AppView.CHARACTER_MMR,
        "teams", AppView.CHARACTER_TEAMS,
        "characters", AppView.CHARACTER_CHARACTERS,
        "matches", AppView.CHARACTER_MATCHES,
        "links", AppView.CHARACTER_LINKS
    );
    private static final String GROUP_DEFAULT_TAB = "group";
    private static final Map<String, AppView> GROUP_TABS = Map.of
    (
        GROUP_DEFAULT_TAB, AppView.GROUP_GROUP,
        "teams", AppView.GROUP_TEAMS,
        "characters", AppView.GROUP_CHARACTERS,
        "matches", AppView.GROUP_MATCHES,
        "clan-history", AppView.GROUP_CLAN_HISTORY,
        "links", AppView.GROUP_LINKS
    );
    private static final String TEAM_HISTORY_DEFAULT_TAB = "history";
    private static final Map<String, AppView> TEAM_HISTORY_TABS = Map.of
    (
        TEAM_HISTORY_DEFAULT_TAB, AppView.TEAM_HISTORY,
        "teams", AppView.TEAM_HISTORY_TEAMS
    );

    private final AppPageService appPageService;
    private final FrontendAccountDataService frontendAccountDataService;

    public AppShellController
    (
        AppPageService appPageService,
        FrontendAccountDataService frontendAccountDataService
    )
    {
        this.appPageService = appPageService;
        this.frontendAccountDataService = frontendAccountDataService;
    }

    /**
     * Adds the shell's model and sets the page's status.
     *
     * @return the shell's view name
     */
    public static String render
    (
        AppPage page,
        Model model,
        HttpServletResponse response,
        FrontendAccountDataService frontendAccountDataService
    )
    throws JsonProcessingException
    {
        response.setStatus(page.status().value());
        model.addAttribute(AppPage.MODEL_ATTRIBUTE, page);
        model.addAttribute
        (
            FrontendAccountDataService.MODEL_ATTRIBUTE,
            frontendAccountDataService.getAccountDataJson()
        );
        return VIEW_NAME;
    }

    private String render
    (
        AppPage page,
        Model model,
        HttpServletResponse response
    )
    throws JsonProcessingException
    {
        return render(page, model, response, frontendAccountDataService);
    }

    /**
     * @return the request's query; empty if it isn't valid form encoding
     */
    private static Optional<UrlQuery> query(HttpServletRequest request)
    {
        try
        {
            return Optional.of(UrlQuery.parse(request.getQueryString()));
        }
        catch(IllegalArgumentException e)
        {
            return Optional.empty();
        }
    }

    /** The view's page for a valid query, otherwise the invalid page. */
    private String render
    (
        AppView view,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model,
        Function<UrlQuery, AppPage> page
    )
    throws JsonProcessingException
    {
        return render
        (
            query(request)
                .map(page)
                .orElseGet(()->AppPageService.invalid(view)),
            model,
            response
        );
    }

    private static String tabSegment(String tab, String defaultTab)
    {
        return tab == null || tab.equals(defaultTab) ? "" : "/" + tab;
    }

    @GetMapping("/")
    public String home(Model model, HttpServletResponse response)
    throws JsonProcessingException
    {
        return render(appPageService.view(AppView.HOME, "/"), model, response);
    }

    @GetMapping({"/ladder", "/ladder/ladder"})
    public String ladder
    (
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        return render
        (
            AppView.LADDER, request, response, model,
            query->appPageService
                .ladder(AppView.LADDER, AppRoute.LADDER, "/ladder", query)
        );
    }

    @GetMapping("/ladder/{tab:activity|race|league|region|tier}")
    public String stats
    (
        @PathVariable("tab") String tab,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        AppView view = STATS_TABS.get(tab);
        return render
        (
            view, request, response, model,
            query->appPageService.ladder
            (
                view, AppRoute.LADDER_FILTER, "/ladder/" + tab, query
            )
        );
    }

    @GetMapping("/stats/match-up")
    public String matchUp
    (
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        return render
        (
            AppView.STATS_MATCH_UP, request, response, model,
            query->appPageService.ladder
            (
                AppView.STATS_MATCH_UP,
                AppRoute.LADDER_FILTER,
                "/stats/match-up",
                query
            )
        );
    }

    /** {@code /stats} shows {@code /stats/online}. */
    @GetMapping({"/stats", "/stats/online"})
    public String online
    (
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        return render
        (
            AppView.ONLINE, request, response, model,
            query->appPageService.online("/stats/online", query)
        );
    }

    /** {@code /search} shows {@code /search/players}. */
    @GetMapping({"/search", "/search/{tab:players|clans|teams|vods}"})
    public String search
    (
        @PathVariable(name = "tab", required = false) String tab,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        String segment = tab == null ? "players" : tab;
        SearchTab searchTab = SEARCH_TABS.get(segment);
        return render
        (
            searchTab.view(), request, response, model,
            query->appPageService.view
            (
                searchTab.view(),
                searchTab.route(),
                "/search/" + segment,
                query
            )
        );
    }

    @GetMapping("/search/streams")
    public String streams(Model model, HttpServletResponse response)
    throws JsonProcessingException
    {
        return render
        (
            appPageService.view(AppView.SEARCH_STREAMS, "/search/streams"),
            model,
            response
        );
    }

    @GetMapping("/personal")
    public String personal(Model model, HttpServletResponse response)
    throws JsonProcessingException
    {
        return render
        (
            appPageService.view(AppView.PERSONAL, "/personal"),
            model,
            response
        );
    }

    @GetMapping("/personal/{tab:characters|following|reports|account}")
    public String personalTab
    (
        @PathVariable("tab") String tab,
        Model model,
        HttpServletResponse response
    )
    throws JsonProcessingException
    {
        return render
        (
            appPageService.view(PERSONAL_TABS.get(tab), "/personal/" + tab),
            model,
            response
        );
    }

    @GetMapping("/personal/ladder")
    public String personalLadder
    (
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        return render
        (
            AppView.PERSONAL_LADDER, request, response, model,
            query->appPageService.view
            (
                AppView.PERSONAL_LADDER,
                AppRoute.LADDER_FILTER,
                "/personal/ladder",
                query
            )
        );
    }

    @GetMapping("/settings")
    public String settings(Model model, HttpServletResponse response)
    throws JsonProcessingException
    {
        return render
        (
            appPageService.view(AppView.SETTINGS, "/settings"),
            model,
            response
        );
    }

    @GetMapping
    ({
        CHARACTER,
        CHARACTER + "/{tab:mmr|teams|characters|matches|links}"
    })
    public String character
    (
        @PathVariable("id") String id,
        @PathVariable(name = "tab", required = false) String tab,
        Model model,
        HttpServletResponse response
    )
    throws JsonProcessingException
    {
        return render
        (
            appPageService.character
            (
                id,
                CHARACTER_TABS.get(tab == null ? CHARACTER_DEFAULT_TAB : tab),
                tabSegment(tab, CHARACTER_DEFAULT_TAB)
            ),
            model,
            response
        );
    }

    @GetMapping
    ({
        "/group",
        "/group/{tab:group|teams|characters|matches|clan-history|links}"
    })
    public String group
    (
        @PathVariable(name = "tab", required = false) String tab,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        AppView view = GROUP_TABS.get(tab == null ? GROUP_DEFAULT_TAB : tab);
        return render
        (
            view, request, response, model,
            query->appPageService.group
            (
                view,
                "/group" + tabSegment(tab, GROUP_DEFAULT_TAB),
                query
            )
        );
    }

    @GetMapping("/versus")
    public String versus
    (
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        return render
        (
            AppView.VERSUS, request, response, model,
            appPageService::versus
        );
    }

    @GetMapping({"/team/history", "/team/history/{tab:history|teams}"})
    public String teamHistory
    (
        @PathVariable(name = "tab", required = false) String tab,
        HttpServletRequest request,
        HttpServletResponse response,
        Model model
    )
    throws JsonProcessingException
    {
        AppView view = TEAM_HISTORY_TABS
            .get(tab == null ? TEAM_HISTORY_DEFAULT_TAB : tab);
        return render
        (
            view, request, response, model,
            query->appPageService.teamHistory
            (
                view,
                "/team/history" + tabSegment(tab, TEAM_HISTORY_DEFAULT_TAB),
                query
            )
        );
    }

}
