// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase
public class AppShellControllerIT
{

    @Autowired
    private MockMvc mvc;

    @ValueSource(strings = {
        "/",
        "/ladder",
        "/ladder/ladder",
        "/ladder/activity",
        "/ladder/race",
        "/ladder/league",
        "/ladder/region",
        "/ladder/tier",
        "/stats",
        "/stats/online",
        "/stats/match-up",
        "/search",
        "/search/players",
        "/search/clans",
        "/search/teams",
        "/search/streams",
        "/search/vods",
        "/personal",
        "/personal/characters",
        "/personal/ladder",
        "/personal/following",
        "/personal/reports",
        "/personal/account",
        "/settings",
        "/character/1",
        "/character/1/mmr",
        "/character/1/teams",
        "/character/1/characters",
        "/character/1/matches",
        "/character/1/links",
        "/group",
        "/group/group",
        "/group/teams",
        "/group/characters",
        "/group/matches",
        "/group/clan-history",
        "/group/links",
        "/versus",
        "/team/history",
        "/team/history/history",
        "/team/history/teams"
    })
    @ParameterizedTest
    public void whenAppRoute_thenAppShellWithoutLegacyScripts(String path)
    throws Exception
    {
        String html = mvc.perform(get(path).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andExpect(view().name(AppShellController.VIEW_NAME))
            .andReturn()
            .getResponse()
            .getContentAsString();

        assertTrue(html.contains("<div id=\"app-root\""));
        assertTrue(html.contains("<template id=\"slot-ad-mobile\">"));
        assertTrue(html.contains("<template id=\"slot-global-message\">"));
        assertTrue(html.contains("<template id=\"slot-ad-small-header\">"));
        assertTrue(html.contains("id=\"sc2pulse-config\""));
        assertFalse(html.contains("/static/script/"));
        assertFalse(html.contains("jquery"));
        assertFalse(html.contains("data-react-root"));
    }

    @ValueSource(strings = {
        "/nope",
        "/ladder/unknown",
        "/ladder/stats-race",
        "/stats/race",
        "/search/player",
        "/personal/following-characters",
        "/character/abc",
        "/character/1/history",
        "/character/1/player",
        "/group/clan",
        "/team/history/global"
    })
    @ParameterizedTest
    public void whenOtherPath_thenNotFound(String path)
    throws Exception
    {
        mvc.perform(get(path).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isNotFound());
    }

}
