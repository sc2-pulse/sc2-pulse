// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.web.util.WebContextUtil;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class MetaControllerIT
{

    @Autowired
    private MockMvc mvc;

    @Autowired
    private WebContextUtil webContextUtil;

    @BeforeAll
    public static void beforeAll(@Autowired SeasonGenerator seasonGenerator)
    {
        seasonGenerator.generateDefaultSeason(1);
    }

    @Test
    public void whenSitemap_thenCanonicalRouteUrls()
    throws Exception
    {
        String sitemap = mvc.perform(get("/sitemap.xml"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();

        // all regions and leagues, the default sort: left out
        assertTrue(sitemap.contains
        (
            "<loc>" + webContextUtil.getPublicUrl() + "ladder?season="
                + SeasonGenerator.DEFAULT_SEASON_ID
                + "&amp;queue=LOTV_1V1&amp;teamType=ARRANGED</loc>"
        ));
        assertTrue(sitemap.contains
        (
            "<loc>" + webContextUtil.getPublicUrl() + "ladder?season="
                + SeasonGenerator.DEFAULT_SEASON_ID
                + "&amp;queue=LOTV_4V4&amp;teamType=RANDOM</loc>"
        ));
        assertFalse(sitemap.contains("type="));
    }

}
