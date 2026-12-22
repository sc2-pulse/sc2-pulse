// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.local.ProPlayer;
import com.nephest.battlenet.sc2.model.local.ProPlayerAccount;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.dao.ProPlayerAccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.ProPlayerDAO;
import com.nephest.battlenet.sc2.web.service.frontend.AppPage;
import com.nephest.battlenet.sc2.web.util.WebContextUtil;
import java.io.ByteArrayInputStream;
import java.net.URI;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;
import javax.xml.parsers.DocumentBuilderFactory;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.w3c.dom.NodeList;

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
    public static void beforeAll
    (
        @Autowired SeasonGenerator seasonGenerator,
        @Autowired ProPlayerDAO proPlayerDAO,
        @Autowired ProPlayerAccountDAO proPlayerAccountDAO
    )
    {
        // character 1 of account 1
        seasonGenerator.generateDefaultSeason(1);
        ProPlayer proPlayer = proPlayerDAO
            .merge(new ProPlayer(null, 1L, "pro", "Pro Player"));
        proPlayerAccountDAO
            .merge(Set.of(new ProPlayerAccount(proPlayer.getId(), 1L)));
    }

    private List<String> sitemapUrls()
    throws Exception
    {
        byte[] sitemap = mvc.perform(get("/sitemap.xml"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsByteArray();
        NodeList locations = DocumentBuilderFactory.newInstance()
            .newDocumentBuilder()
            .parse(new ByteArrayInputStream(sitemap))
            .getElementsByTagName("loc");
        return IntStream.range(0, locations.getLength())
            .mapToObj(i->locations.item(i).getTextContent())
            .toList();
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

    /** Search engines drop or report sitemap URLs that aren't. */
    @Test
    public void whenSitemap_thenUrlsAreIndexableCanonicalPages()
    throws Exception
    {
        List<String> urls = sitemapUrls();

        String publicUrl = webContextUtil.getPublicUrl();
        assertTrue(urls.contains(publicUrl + "character/1"));
        for(String url : urls)
        {
            assertTrue(url.startsWith(publicUrl), url);
            // a URI is sent as it is, a string would be encoded again
            URI uri = URI.create("/" + url.substring(publicUrl.length()));
            AppPage page = (AppPage) mvc
                .perform(get(uri).accept(MediaType.TEXT_HTML))
                .andExpect(status().isOk())
                .andExpect(header().doesNotExist("X-Robots-Tag"))
                .andReturn()
                .getModelAndView()
                .getModel()
                .get(AppPage.MODEL_ATTRIBUTE);
            assertEquals(url, page.canonicalUrl());
            assertFalse(page.noindex(), url);
        }
    }

}
