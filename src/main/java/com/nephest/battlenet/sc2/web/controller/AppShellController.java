// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendAccountDataService;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Serves the React app shell for the app routes (frontend migration plan
 * §11.1). The routes are listed explicitly: any other path is a 404.
 */
@Hidden @Controller @HtmlController
public class AppShellController
{

    public static final String VIEW_NAME = "app";

    private static final String CHARACTER = "/character/{id:[0-9]+}";

    private final FrontendAccountDataService frontendAccountDataService;

    public AppShellController
    (
        FrontendAccountDataService frontendAccountDataService
    )
    {
        this.frontendAccountDataService = frontendAccountDataService;
    }

    @GetMapping
    ({
        "/",
        "/ladder",
        "/ladder/{tab:ladder|activity|race|league|region|tier}",
        "/stats",
        "/stats/{tab:online|match-up}",
        "/search",
        "/search/{tab:players|clans|teams|streams|vods}",
        "/personal",
        "/personal/{tab:characters|ladder|following|reports|account}",
        "/settings",
        CHARACTER,
        CHARACTER + "/{tab:mmr|teams|characters|matches|links}",
        "/group",
        "/group/{tab:group|teams|characters|matches|clan-history|links}",
        "/versus",
        "/team/history",
        "/team/history/{tab:history|teams}"
    })
    public String app(Model model)
    throws JsonProcessingException
    {
        model.addAttribute
        (
            FrontendAccountDataService.MODEL_ATTRIBUTE,
            frontendAccountDataService.getAccountDataJson()
        );
        return VIEW_NAME;
    }

}
