// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service;

import static com.nephest.battlenet.sc2.web.util.MvcTestUtil.flattened;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItems;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.Application;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.Cron;
import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.config.filter.NoCacheFilter;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.local.dao.EvidenceDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderMatchDAO;
import com.nephest.battlenet.sc2.service.AccountFollowingService;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendCharacterReportInfo;
import com.nephest.battlenet.sc2.web.service.frontend.FrontendRuntimeConfig;
import com.nephest.battlenet.sc2.web.service.frontend.ViteManifest;
import java.io.InputStream;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.util.DigestUtils;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class MvcIT
{

    private static final Pattern RUNTIME_CONFIG_PATTERN = Pattern.compile
    (
        "<script type=\"application/json\" id=\"sc2pulse-config\">"
            + "([^<]*)</script>"
    );

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ViteManifest viteManifest;

    @Autowired
    private LadderMatchDAO ladderMatchDAO;

    @Autowired
    private AccountFollowingService accountFollowingService;

    @Autowired
    private EvidenceDAO evidenceDAO;

    @Value("classpath:/static/script/shared/sc2pulse-util.min.js")
    private Resource sc2PulseUtilResource;

    @Value("${com.nephest.battlenet.sc2.cors.allowed-origin-patterns:#{''}}")
    private List<String> corsAllowedOriginPatterns;

    @CsvSource
    ({
        "/static/sc2.css, text/css",
        "/webjars/bootstrap/css/bootstrap.min.css, text/css",
        "/static/script/shared/sc2pulse-util.min.js, application/javascript"
    })
    @ParameterizedTest
    public void staticResourcesMustHaveCacheControl(String url, String contentType)
    throws Exception
    {
        mvc.perform(get(url).contentType(contentType))
            .andExpect(status().isOk())
            // 1 year cache
            .andExpect(header().string("Cache-Control", "max-age=31536000, must-revalidate"));
    }

    @Test
    public void whenSupportedApiOrigin_then200AndCors()
    throws Exception
    {
        String origin = "https://sub.cors.test.localhost";
        mvc.perform
        (
            get("/api/seasons")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.ORIGIN, origin)
                .with(csrf())
        )
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin))
            .andExpect(header().string(HttpHeaders.VARY, containsString(HttpHeaders.ORIGIN)));
    }

    @Test
    public void whenSupportedApiOriginPreflight_then200AndCors()
    throws Exception
    {
        String origin = "https://sub.cors.test.localhost";
        mvc.perform
        (
            options("/api/seasons")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.ORIGIN, origin)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .header
                (
                    HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS,

                    HttpHeaders.CONTENT_TYPE,
                    "Custom-Header"
                )
                .with(csrf())
        )
            .andExpect(status().isOk())
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, origin))
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_METHODS, "GET"))
            .andExpect(header().stringValues(
                HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS,

                flattened(containsInAnyOrder(
                    HttpHeaders.CONTENT_TYPE,
                    "Custom-Header"
                ))
            ))
            .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_MAX_AGE, "3600"))
            .andExpect(header().stringValues(
                HttpHeaders.VARY,

                flattened(hasItems(
                    HttpHeaders.ORIGIN,
                    HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD,
                    HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS
                ))
            ))
            .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS));
    }

    @Test
    public void whenUnsupportedApiOrigin_then403AndNoCors()
    throws Exception
    {
        mvc.perform
        (
            get("/api/seasons")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.ORIGIN, "https://sub.cors1.test.localhost")
                .with(csrf())
        )
            .andExpect(status().isForbidden())
            .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    public void testSc2PulseUtilLoader()
    throws Exception
    {
        String md5Hash;
        try (InputStream is = sc2PulseUtilResource.getInputStream()) {
            md5Hash = DigestUtils.md5DigestAsHex(is);
        }
        ResultActions actions = mvc.perform
        (
            get("/static/script/shared/sc2pulse-util-loader.js")
                .contentType("application/javascript")
        )
            .andExpect(status().isOk());
        for(Map.Entry<String, String> entry : NoCacheFilter.NO_CACHE_HEADERS.entrySet())
            actions = actions.andExpect(header().string(entry.getKey(), entry.getValue()));
        actions.andExpect(content().string(
            "export * from './sc2pulse-util.min-" + md5Hash + ".js';"))
            .andReturn();
    }

    @Test
    public void whenHtmlPage_thenIncludeViteEntryAndServeIt()
    throws Exception
    {
        String entryPath = ViteManifest.BASE_PATH
            + viteManifest.getEntry("index.ts").file();
        String html = mvc
            .perform(get("/personal/settings").contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        Matcher src = Pattern
            .compile("<script type=\"module\" src=\"([^\"]+)\"></script>")
            .matcher(html);
        assertTrue(src.find(), "Vite entry script not found");
        String entryUrl = src.group(1);
        // No resource chain version suffix: lazy chunks import the entry by its
        // Vite file name, another URL would run the app twice.
        assertEquals(entryPath, entryUrl);

        mvc.perform(get(entryUrl))
            .andExpect(status().isOk())
            .andExpect(content().contentTypeCompatibleWith("application/javascript"))
            .andExpect(header().string("Cache-Control", "max-age=31536000, must-revalidate"));
    }

    @ValueSource(strings = {
        "/about",
        "/contacts",
        "/login",
        "/privacy-policy",
        "/terms-of-service"
    })
    @ParameterizedTest
    public void whenServerPage_thenNoAppOrLegacyScripts(String path)
    throws Exception
    {
        String html = mvc.perform(get(path).contentType(MediaType.TEXT_HTML))
            .andReturn()
            .getResponse()
            .getContentAsString();
        assertTrue(html.contains("</footer>"), "Not a layout page");
        assertFalse(html.contains(ViteManifest.BASE_PATH));
        assertFalse(html.contains("/static/script/"));
        assertFalse(html.contains("/webjars/jquery/"));
        assertFalse(html.contains("id=\"sc2pulse-config\""));
    }

    @CsvSource({
        "/login, false",
        "/login?oauthError=1, true"
    })
    @ParameterizedTest
    public void whenLoginPage_thenShowErrorOnlyAfterFailedAuth
    (
        String path,
        boolean hasError
    )
    throws Exception
    {
        String html = mvc.perform(get(path).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        assertTrue(html.contains("Easy access to your stats"));
        assertEquals
        (
            hasError,
            html.contains("The authentication attempt failed")
        );
    }

    private FrontendRuntimeConfig getRuntimeConfig
    (
        MockHttpServletRequestBuilder request
    )
    throws Exception
    {
        String html = mvc.perform(request.contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        Matcher config = RUNTIME_CONFIG_PATTERN.matcher(html);
        assertTrue(config.find(), "Runtime config block not found");
        // like the browser; the app mapper reads empty strings as null
        return new ObjectMapper()
            .findAndRegisterModules()
            .readValue(config.group(1), FrontendRuntimeConfig.class);
    }

    @Test
    public void whenAnonymousHtmlPage_thenRenderRuntimeConfig()
    throws Exception
    {
        FrontendRuntimeConfig config =
            getRuntimeConfig(get("/personal/settings"));

        assertEquals("", config.contextPath());
        assertEquals(Application.VERSION, config.applicationVersion());
        assertNull(config.authenticatedName());
        assertEquals(List.of(), config.roles());
        assertEquals
        (
            Duration.ofMinutes(30).toSeconds(),
            config.sessionTimeoutSeconds()
        );
        assertEquals
        (
            ladderMatchDAO.getResultsPerPage(),
            config.matchBatchSize()
        );
        assertEquals
        (
            accountFollowingService.getFollowingMax(),
            config.followingMax()
        );
        assertNull(config.characterReportInfo());
    }

    @Test
    public void whenModeratorHtmlPage_thenRenderCharacterReportInfo()
    throws Exception
    {
        FrontendRuntimeConfig config = getRuntimeConfig
        (
            get("/personal/settings").with(user("user")
                .authorities(SC2PulseAuthority.MODERATOR))
        );

        FrontendCharacterReportInfo info = config.characterReportInfo();
        assertNotNull(info);
        assertEquals(evidenceDAO.getRequiredVotes(), info.requiredVotes());
        assertEquals
        (
            Cron.getNextCharacterReportUpdateTime().toInstant(),
            info.nextUpdate().toInstant()
        );
        assertEquals(List.of(), info.modTags());
    }

    @Test
    public void whenAuthenticatedHtmlPage_thenRenderEscapedRuntimeConfig()
    throws Exception
    {
        // the config block must survive text that would end the script element
        String name = "</script><script>alert(1)</script>";

        FrontendRuntimeConfig config =
            getRuntimeConfig(get("/personal/settings").with(user(name)));

        assertEquals(name, config.authenticatedName());
    }

    @Test
    public void whenAuthenticatedHtmlPage_thenRenderRolesOnly()
    throws Exception
    {
        FrontendRuntimeConfig config = getRuntimeConfig
        (
            get("/personal/settings").with(user("user").authorities
            (
                SC2PulseAuthority.MODERATOR,
                new SimpleGrantedAuthority("SCOPE_openid"),
                SC2PulseAuthority.REVEALER
            ))
        );

        assertEquals
        (
            List.of(SC2PulseAuthority.REVEALER, SC2PulseAuthority.MODERATOR),
            config.roles()
        );
    }

}
