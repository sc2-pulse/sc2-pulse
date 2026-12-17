// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendAccountDataService;
import io.swagger.v3.oas.annotations.Hidden;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@Hidden @Controller @HtmlController
public class CoreHtmlController
{

    @Value("#{environment['com.nephest.battlenet.sc2.donate'] != null}")
    private boolean donate;

    @Value("#{environment.acceptsProfiles('blizzard')}")
    private boolean blizzardEnabled;

    @Value("#{environment.acceptsProfiles('discord')}")
    private boolean discordEnabled;

    @Autowired
    private FrontendAccountDataService frontendAccountDataService;

    @GetMapping("/")
    public String home(Model model)
    throws JsonProcessingException
    {
        addAccountData(model);
        return "home";
    }

    @GetMapping("/login")
    public String login()
    {
        return "login";
    }

    @GetMapping("/terms-of-service")
    public String termsOfService()
    {
        return "terms-of-service";
    }

    @GetMapping("/privacy-policy")
    public String privacyPolicy()
    {
        return "privacy-policy";
    }

    @GetMapping("/about")
    public String about()
    {
        return "about";
    }

    @GetMapping("/status")
    public String status()
    throws NoResourceFoundException
    {
        if(!blizzardEnabled) throw new NoResourceFoundException(HttpMethod.GET, "/status");

        return "status";
    }

    @GetMapping("/contacts")
    public String contacts()
    {
        return "contacts";
    }

    @GetMapping("/donate")
    public String donate()
    throws NoResourceFoundException
    {
        if(donate) return "donate";
        
        throw new NoResourceFoundException(HttpMethod.GET, "/donate");
    }

    @GetMapping("/team/history")
    public String teamHistory(Model model)
    throws JsonProcessingException
    {
        addAccountData(model);
        return "team-history";
    }

    @GetMapping("/discord/bot")
    public String discordBot()
    throws NoResourceFoundException
    {
        if(!discordEnabled) throw new NoResourceFoundException(HttpMethod.GET, "/discord/bot");

        return "discord-bot";
    }

    // Pages whose player links or personal section need the account.
    private void addAccountData(Model model)
    throws JsonProcessingException
    {
        model.addAttribute
        (
            FrontendAccountDataService.MODEL_ATTRIBUTE,
            frontendAccountDataService.getAccountDataJson()
        );
    }

}
