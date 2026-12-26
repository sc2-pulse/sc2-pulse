// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.controller;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.net.GlobalControllerAdvice;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.local.Clan;
import com.nephest.battlenet.sc2.model.local.ClanMember;
import com.nephest.battlenet.sc2.model.local.PlayerCharacter;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.ClanMemberDAO;
import com.nephest.battlenet.sc2.model.local.dao.PlayerCharacterDAO;
import com.nephest.battlenet.sc2.model.local.dao.TeamDAO;
import com.nephest.battlenet.sc2.model.local.inner.TeamLegacyUid;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.web.service.frontend.AppHeadTexts;
import com.nephest.battlenet.sc2.web.service.frontend.AppPage;
import com.nephest.battlenet.sc2.web.util.WebContextUtil;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.util.HtmlUtils;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class AppShellControllerIT
{

    private static final String LADDER =
        "season=1&queue=LOTV_1V1&teamType=ARRANGED";
    /** Markup in user data: none of it may leave its element. */
    private static final String MARKUP_NAME = "</script><b>x\"'&<!--";
    private static final String MARKUP_TAG = "<!--";
    private static final String HOME_DESCRIPTION =
        "Comprehensive ladder statistics for StarCraft2. Online population,"
            + " mmr ranking, race/league/region distribution, tier mmr ranges,"
            + " match history, pro player unmasking and earnings.";
    private static final String NOT_FOUND_TITLE = "404 - Not Found - SC2 Pulse";

    private static final Pattern TITLE =
        Pattern.compile("<title>(.*?)</title>", Pattern.DOTALL);
    private static final Pattern DESCRIPTION =
        Pattern.compile("<meta name=\"description\" content=\"([^\"]*)\"");
    private static final Pattern CANONICAL =
        Pattern.compile("<link rel=\"canonical\" href=\"([^\"]*)\"");
    private static final Pattern OG_TYPE =
        Pattern.compile("<meta property=\"og:type\" content=\"([^\"]*)\"");
    private static final Pattern OG_URL =
        Pattern.compile("<meta property=\"og:url\" content=\"([^\"]*)\"");
    private static final Pattern ROUTE_DATA = Pattern.compile
    (
        "<script type=\"application/json\" id=\"sc2pulse-route-data\">"
            + "(.*?)</script>",
        Pattern.DOTALL
    );

    private static final Pattern STRUCTURED_DATA = Pattern.compile
    (
        "<script type=\"application/ld\\+json\">(.*?)</script>",
        Pattern.DOTALL
    );

    private static final Pattern ANALYTICS_SCRIPT = Pattern.compile
    (
        "<script>(\\s*window\\.dataLayer.*?)</script>",
        Pattern.DOTALL
    );

    private static int clanId;
    private static int markupClanId;
    private static String teamUid1;
    private static String teamUid2;

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private WebContextUtil webContextUtil;

    @Autowired
    private ConfigurableEnvironment environment;

    @BeforeAll
    public static void beforeAll
    (
        @Autowired SeasonGenerator seasonGenerator,
        @Autowired PlayerCharacterDAO playerCharacterDAO,
        @Autowired ClanDAO clanDAO,
        @Autowired ClanMemberDAO clanMemberDAO,
        @Autowired TeamDAO teamDAO
    )
    {
        // characters 1 "character#0" and 2 "character#10" with 1v1 teams
        seasonGenerator.generateDefaultSeason(2);
        Clan clan = clanDAO
            .merge(Set.of(new Clan(null, "AURA", Region.EU, "Aurora")))
            .iterator().next();
        Clan markupClan = clanDAO
            .merge(Set.of(new Clan(null, MARKUP_TAG, Region.EU, "x")))
            .iterator().next();
        clanId = clan.getId();
        markupClanId = markupClan.getId();
        PlayerCharacter character2 = playerCharacterDAO
            .find(Region.EU, SeasonGenerator.DEFAULT_REALM, 10L)
            .orElseThrow();
        playerCharacterDAO.merge(new PlayerCharacter
        (
            null, character2.getAccountId(), Region.EU, 10L,
            SeasonGenerator.DEFAULT_REALM, MARKUP_NAME + "#1"
        ));
        clanMemberDAO.merge(Set.of
        (
            new ClanMember(1L, clan.getId()),
            new ClanMember(character2.getId(), markupClan.getId())
        ));
        teamUid1 = TeamLegacyUid.of(teamDAO.findById(1L).orElseThrow())
            .toPulseString();
        teamUid2 = TeamLegacyUid.of(teamDAO.findById(2L).orElseThrow())
            .toPulseString();
    }

    /** The shell's head and route data. */
    private record Page
    (
        String html,
        String title,
        String description,
        String canonical,
        String ogType,
        String ogUrl,
        boolean noindex,
        String routeData,
        String structuredData
    )
    {}

    private static String find(Pattern pattern, String html)
    {
        Matcher matcher = pattern.matcher(html);
        return matcher.find() ? matcher.group(1) : null;
    }

    private static String unescaped(Pattern pattern, String html)
    {
        String value = find(pattern, html);
        return value == null ? null : HtmlUtils.htmlUnescape(value);
    }

    private Page page(MockHttpServletRequestBuilder request, int status)
    throws Exception
    {
        String html = mvc.perform(request.accept(MediaType.TEXT_HTML))
            .andExpect(status().is(status))
            .andExpect(view().name(AppShellController.VIEW_NAME))
            .andReturn()
            .getResponse()
            .getContentAsString();
        return new Page
        (
            html,
            unescaped(TITLE, html),
            unescaped(DESCRIPTION, html),
            unescaped(CANONICAL, html),
            unescaped(OG_TYPE, html),
            unescaped(OG_URL, html),
            html.contains("<meta name=\"robots\" content=\"noindex\""),
            find(ROUTE_DATA, html),
            find(STRUCTURED_DATA, html)
        );
    }

    private Page page(String path, int status)
    throws Exception
    {
        return page(get(path), status);
    }

    private String url(String path)
    {
        return webContextUtil.getPublicUrl() + path.substring(1);
    }

    private JsonNode api(MockHttpServletRequestBuilder request)
    throws Exception
    {
        return objectMapper.readTree(mvc.perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString());
    }

    public static Stream<String> appRoutes()
    {
        String group = "?characterId=1";
        String teams = "?teamLegacyUid=" + teamUid1;
        return Stream.of
        (
            "/",
            "/ladder",
            "/ladder/ladder",
            "/ladder?" + LADDER,
            "/ladder/ladder?" + LADDER,
            "/ladder/activity",
            "/ladder/race",
            "/ladder/league",
            "/ladder/region",
            "/ladder/tiers",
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
            "/personal/settings",
            "/character/1",
            "/character/1/mmr",
            "/character/1/teams",
            "/character/1/characters",
            "/character/1/matches",
            "/character/1/links",
            "/group" + group,
            "/group/group" + group,
            "/group/teams" + group,
            "/group/characters" + group,
            "/group/matches" + group,
            "/group/clan-history" + group,
            "/group/links" + group,
            "/versus?clan1=" + clanId + "&clan2=" + markupClanId,
            "/team/history" + teams,
            "/team/history/history" + teams,
            "/team/history/teams" + teams
        );
    }

    @MethodSource("appRoutes")
    @ParameterizedTest
    public void whenAppRoute_thenAppShellWithoutLegacyScripts(String path)
    throws Exception
    {
        String html = page(path, 200).html();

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
        "/settings",
        "/settings/advanced",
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
        mvc.perform(get(path).accept(MediaType.TEXT_HTML))
            .andExpect(status().isNotFound());
    }

    private static String seasonMonth()
    {
        Instant end = SeasonGenerator.DEFAULT_SEASON_END.toInstant();
        Instant now = SC2Pulse.instant();
        return DateTimeFormatter.ofPattern("MM/yyyy", Locale.US)
            .withZone(ZoneOffset.UTC)
            .format(end.isAfter(now) ? now : end);
    }

    /**
     * @return path, title (with the site name), description, canonical path
     * (null: none), og:type
     */
    public static Stream<Arguments> heads()
    {
        String season = "2020 season 1 (1) (" + seasonMonth() + ")";
        String character1 = "character/battletag#0 career best MMR for all"
            + " brackets/races, all seasons teams, mmr history, profile links."
            + " Social media links, match history, personal info for pro"
            + " players";
        return Stream.of
        (
            Arguments.of
            (
                "/", "Stats - SC2 Pulse", HOME_DESCRIPTION, "/", "website"
            ),
            // variants: order, case, defaults, unknown parameters
            Arguments.of
            (
                "/ladder?teamType=arranged&queue=lotv_1v1&season=01"
                    + "&sort=-rating&utm_source=x",
                "1V1 MMR Ladder, " + season + " - SC2 Pulse",
                "MMR Ladder. Regions: US, EU, KR, CN. Leagues: bronze, silver,"
                    + " gold, platinum, diamond, master, grandmaster. Team"
                    + " 1V1, " + season + ".",
                "/ladder?" + LADDER,
                "website"
            ),
            Arguments.of
            (
                "/ladder/ladder?" + LADDER + "&region=US&region=EU&region=KR"
                    + "&region=CN",
                "1V1 MMR Ladder, " + season + " - SC2 Pulse",
                null,
                "/ladder?" + LADDER,
                "website"
            ),
            Arguments.of
            (
                "/ladder/race?league=gold&league=bronze&" + LADDER,
                "1V1 Race distribution, " + season + " - SC2 Pulse",
                "Race distribution. Regions: US, EU, KR, CN. Leagues: bronze,"
                    + " gold. Team 1V1, " + season + ".",
                "/ladder/race?" + LADDER + "&league=BRONZE&league=GOLD",
                "website"
            ),
            // the bare ladder: the form only
            Arguments.of
            (
                "/ladder", "MMR Ladder - SC2 Pulse", HOME_DESCRIPTION,
                "/ladder", "website"
            ),
            Arguments.of
            (
                "/ladder/ladder?utm_source=x", "MMR Ladder - SC2 Pulse",
                HOME_DESCRIPTION, "/ladder", "website"
            ),
            Arguments.of
            (
                "/ladder/tiers", "Tier MMR ranges - SC2 Pulse",
                HOME_DESCRIPTION, "/ladder/tiers", "website"
            ),
            Arguments.of
            (
                "/stats", "Online - SC2 Pulse", null, "/stats/online",
                "website"
            ),
            Arguments.of
            (
                "/stats/online?period=DAY&to=1735776000000",
                "Online 2025-01-01T00:00:00.000Z - 2025-01-02T00:00:00.000Z"
                    + " - SC2 Pulse",
                null,
                "/stats/online?to=1735776000000&period=DAY",
                "website"
            ),
            Arguments.of
            (
                "/search", "Player search - SC2 Pulse", null,
                "/search/players", "website"
            ),
            Arguments.of
            (
                "/search/players?foo=1&name=+Serral",
                "Player search - SC2 Pulse",
                null,
                "/search/players?name=Serral",
                "website"
            ),
            Arguments.of
            (
                "/personal/account", "Personal account - SC2 Pulse",
                "Personal account", "/personal/account", "website"
            ),
            Arguments.of
            (
                "/personal/settings", "Settings - SC2 Pulse",
                "Tailor viewing experience to your liking",
                "/personal/settings", "website"
            ),
            Arguments.of
            (
                "/character/01/mmr",
                "[AURA]character(#0) MMR history - SC2 Pulse",
                character1,
                "/character/1",
                "profile"
            ),
            Arguments.of
            (
                "/character/1/teams",
                "[AURA]character(#0) Teams - SC2 Pulse",
                character1,
                "/character/1/teams",
                "profile"
            ),
            Arguments.of
            (
                "/group/group?utm=1&characterId=01",
                "character - Group - SC2 Pulse",
                "Characters, teams, matches, clan history and links of"
                    + " character.",
                "/group?characterId=1",
                "website"
            ),
            Arguments.of
            (
                "/group/clan-history?clanId=" + clanId,
                "[AURA] Aurora - Clan history - SC2 Pulse",
                null,
                "/group/clan-history?clanId=" + clanId,
                "website"
            ),
            Arguments.of
            (
                "/versus?clan2=" + markupClanId + "&clan1=" + clanId,
                "[AURA] VS [" + MARKUP_TAG + "] - SC2 Pulse",
                "Head-to-head matches of [AURA] VS [" + MARKUP_TAG + "].",
                "/versus?clan1=" + clanId + "&clan2=" + markupClanId,
                "website"
            )
        );
    }

    @MethodSource("heads")
    @ParameterizedTest(name = "{0}")
    public void testHead
    (
        String path,
        String title,
        String description,
        String canonicalPath,
        String ogType
    )
    throws Exception
    {
        Page page = page(path, 200);

        assertEquals(title, page.title());
        if(description != null) assertEquals(description, page.description());
        assertEquals(url(canonicalPath), page.canonical());
        assertEquals(page.canonical(), page.ogUrl());
        assertEquals(ogType, page.ogType());
        assertFalse(page.noindex());
    }

    @Test
    public void whenTeamHistory_thenTitleOfItsTeamsAndCanonicalUrl()
    throws Exception
    {
        Page page = page
        (
            "/team/history/history?teamLegacyUid=" + teamUid2
                + "&teamLegacyUid=" + teamUid1,
            200
        );
        List<JsonNode> teams = new ArrayList<>();
        api(get("/api/teams")
            .queryParam("last", "true")
            .queryParam("teamLegacyUid", teamUid1, teamUid2))
            .forEach(teams::add);
        List<JsonNode> sorted = AppHeadTexts.sortTeamsByRating(teams);

        assertEquals
        (
            AppHeadTexts.teamHistoryTitle(sorted) + " - SC2 Pulse",
            page.title()
        );
        assertEquals
        (
            "Complete team MMR history, 2 teams.",
            page.description()
        );
        assertEquals
        (
            url("/team/history?teamLegacyUid=" + teamUid2
                + "&teamLegacyUid=" + teamUid1),
            page.canonical()
        );
    }

    @ValueSource(strings = {
        "/ladder?" + LADDER + "&after=abc",
        "/ladder?" + LADDER + "&before=abc&sort=rating",
        "/search/clans?tagOrName=a&after=abc"
    })
    @ParameterizedTest
    public void whenCursorPage_thenNoindexWithoutCanonical(String path)
    throws Exception
    {
        Page page = page(path, 200);

        assertTrue(page.noindex());
        assertNull(page.canonical());
        assertNull(page.ogUrl());
        assertNull(page.structuredData());
    }

    @ValueSource(strings = {
        "/ladder?season=x&queue=LOTV_1V1&teamType=ARRANGED",
        "/ladder?season=2147483648&queue=LOTV_1V1&teamType=ARRANGED",
        "/ladder/race?season=2147483648&queue=LOTV_1V1&teamType=ARRANGED",
        "/ladder/race?season=1",
        "/ladder?sort=rating",
        "/ladder?after=abc",
        "/stats/online?to=1&period=YEAR",
        "/search/players?name=a&name=b",
        "/search/teams?league=GOLD",
        "/search/teams?region=EU",
        "/personal/ladder?season=1",
        "/group",
        "/group?characterId=x",
        "/group?clanId=2147483648",
        "/versus",
        "/versus?clan1=1",
        "/versus?clan1=2147483648&clan2=1",
        "/versus?clan1=1&clan2=2147483648",
        "/team/history",
        "/team/history?teamLegacyUid=x.y"
    })
    @ParameterizedTest
    public void whenInvalidParameters_thenBadRequestWithoutCanonical
    (
        String path
    )
    throws Exception
    {
        Page page = page(path, 400);

        assertNull(page.canonical());
        assertNull(page.routeData());
        assertTrue(page.html().contains("<div id=\"app-root\""));
    }

    public static Stream<String> missingEntities()
    {
        return Stream.of
        (
            "/character/999999",
            "/character/99999999999999999999",
            "/character/999999/teams",
            "/group?characterId=999999",
            "/group/teams?clanId=999999",
            "/versus?clan1=" + clanId + "&clan2=999999",
            "/team/history?teamLegacyUid=201-0-2-999.999"
        );
    }

    @MethodSource("missingEntities")
    @ParameterizedTest
    public void whenMissingEntity_thenNotFoundAppShell(String path)
    throws Exception
    {
        Page page = page(path, 404);

        assertEquals(NOT_FOUND_TITLE, page.title());
        assertEquals("Such page does not exist", page.description());
        assertNull(page.canonical());
        assertNull(page.routeData());
        assertNull(page.structuredData());
        assertTrue(page.html().contains("<div id=\"app-root\""));
    }

    @Test
    public void whenOldTeamLegacyUid_thenGone()
    throws Exception
    {
        mvc.perform(get("/team/history")
                .queryParam("teamLegacyUid", "201-0-2-999")
                .accept(MediaType.TEXT_HTML))
            .andExpect(status().isGone());
    }

    @Test
    public void whenUnknownPath_thenNotFoundAppShell()
    throws Exception
    {
        Page page = page
        (
            get("/error")
                .requestAttr(RequestDispatcher.ERROR_STATUS_CODE, 404)
                .requestAttr(RequestDispatcher.ERROR_REQUEST_URI, "/nope"),
            404
        );

        assertEquals(NOT_FOUND_TITLE, page.title());
        assertNull(page.canonical());
        assertTrue(page.html().contains("<div id=\"app-root\""));
    }

    @Test
    public void whenUnknownApiPath_thenNoAppShell()
    throws Exception
    {
        String viewName = mvc.perform(get("/error")
                .requestAttr(RequestDispatcher.ERROR_STATUS_CODE, 404)
                .requestAttr(RequestDispatcher.ERROR_REQUEST_URI, "/api/nope")
                .accept(MediaType.TEXT_HTML))
            .andExpect(status().isNotFound())
            .andReturn()
            .getModelAndView()
            .getViewName();

        assertNotEquals(AppShellController.VIEW_NAME, viewName);
    }

    private JsonNode routeData(Page page, String name)
    throws Exception
    {
        JsonNode data = objectMapper.readTree(page.routeData());
        assertTrue(data.get("loadedAt").isNumber());
        return data.get(name);
    }

    @Test
    public void whenCharacter_thenRouteDataIsTheApiBody()
    throws Exception
    {
        JsonNode entry =
            routeData(page("/character/1/links", 200), "character");

        assertEquals("characterId=1", entry.get("search").asText());
        assertEquals
        (
            api(get("/api/characters").queryParam("characterId", "1")),
            entry.get("body")
        );
    }

    @Test
    public void whenGroup_thenRouteDataIsTheApiBody()
    throws Exception
    {
        JsonNode entry = routeData
        (
            page("/group?clanId=" + clanId + "&characterId=1", 200),
            "groupEntities"
        );

        assertEquals
        (
            "characterId=1&clanId=" + clanId,
            entry.get("search").asText()
        );
        assertEquals
        (
            api(get("/api/entities")
                .queryParam("characterId", "1")
                .queryParam("clanId", String.valueOf(clanId))),
            entry.get("body")
        );
    }

    @Test
    public void whenTeamHistory_thenRouteDataIsTheApiBody()
    throws Exception
    {
        JsonNode entry = routeData
        (
            page("/team/history?teamLegacyUid=" + teamUid1, 200),
            "lastTeams"
        );

        assertEquals
        (
            "teamLegacyUid=" + teamUid1,
            entry.get("search").asText()
        );
        assertEquals
        (
            api(get("/api/teams")
                .queryParam("last", "true")
                .queryParam("teamLegacyUid", teamUid1)),
            entry.get("body")
        );
    }

    @Test
    public void whenVersus_thenNoRouteData()
    throws Exception
    {
        String path = "/versus?clan1=" + clanId + "&clan2=" + markupClanId;
        assertNull(page(path, 200).routeData());
    }

    @Test
    public void whenMarkupInNames_thenItStaysInItsElements()
    throws Exception
    {
        Page page = page("/character/2", 200);

        // Escaped everywhere: the raw markup never reaches the HTML.
        assertFalse(page.html().contains("</script><b>"));
        assertFalse(page.html().contains("[" + MARKUP_TAG + "]"));
        assertEquals
        (
            "[" + MARKUP_TAG + "]" + MARKUP_NAME + "(#1) MMR history"
                + " - SC2 Pulse",
            page.title()
        );
        assertTrue(page.description().startsWith(MARKUP_NAME + "/"));
        // The JSON block ends at its own </script> and parses back.
        assertEquals
        (
            api(get("/api/characters").queryParam("characterId", "2")),
            routeData(page, "character").get("body")
        );
        assertEquals
        (
            MARKUP_NAME,
            objectMapper.readTree(page.structuredData())
                .at("/@graph/0/itemListElement/2/name")
                .asText()
        );
    }

    /**
     * @return path, the expected JSON-LD nodes; "{url}" is the public URL
     */
    public static Stream<Arguments> structuredData()
    {
        String ladderTitle =
            "1V1 MMR Ladder, 2020 season 1 (1) (" + seasonMonth() + ")";
        return Stream.of
        (
            Arguments.of
            (
                "/",
                """
                [
                  {
                    "@type": "WebSite",
                    "name": "SC2 Pulse",
                    "url": "{url}",
                    "publisher": {"@id": "{url}#organization"}
                  },
                  {
                    "@type": "Organization",
                    "@id": "{url}#organization",
                    "name": "SC2 Pulse",
                    "url": "{url}",
                    "logo": "{url}static/icon/misc/favicon-128.png"
                  }
                ]
                """
            ),
            Arguments.of
            (
                "/ladder",
                """
                [{"@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1,
                    "name": "SC2 Pulse", "item": "{url}"},
                  {"@type": "ListItem", "position": 2,
                    "name": "MMR Ladder", "item": "{url}ladder"}
                ]}]
                """
            ),
            Arguments.of
            (
                "/ladder?utm_source=x&" + LADDER,
                """
                [{"@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1,
                    "name": "SC2 Pulse", "item": "{url}"},
                  {"@type": "ListItem", "position": 2,
                    "name": "MMR Ladder", "item": "{url}ladder"},
                  {"@type": "ListItem", "position": 3,
                    "name": "%s", "item": "{url}ladder?%s"}
                ]}]
                """.formatted(ladderTitle, LADDER)
            ),
            Arguments.of
            (
                "/character/1/teams",
                """
                [{"@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1,
                    "name": "SC2 Pulse", "item": "{url}"},
                  {"@type": "ListItem", "position": 2,
                    "name": "Player search", "item": "{url}search/players"},
                  {"@type": "ListItem", "position": 3,
                    "name": "character", "item": "{url}character/1"},
                  {"@type": "ListItem", "position": 4,
                    "name": "Teams", "item": "{url}character/1/teams"}
                ]}]
                """
            ),
            Arguments.of
            (
                "/group?clanId=" + clanId,
                """
                [{"@type": "BreadcrumbList", "itemListElement": [
                  {"@type": "ListItem", "position": 1,
                    "name": "SC2 Pulse", "item": "{url}"},
                  {"@type": "ListItem", "position": 2,
                    "name": "Clan search", "item": "{url}search/clans"},
                  {"@type": "ListItem", "position": 3,
                    "name": "[AURA] Aurora", "item": "{url}group?clanId=%s"}
                ]}]
                """.formatted(clanId)
            )
        );
    }

    @MethodSource("structuredData")
    @ParameterizedTest(name = "{0}")
    public void testStructuredData(String path, String expectedNodes)
    throws Exception
    {
        JsonNode document =
            objectMapper.readTree(page(path, 200).structuredData());

        assertEquals("https://schema.org", document.get("@context").asText());
        assertEquals
        (
            objectMapper.readTree
            (
                expectedNodes.replace("{url}", webContextUtil.getPublicUrl())
            ),
            document.get("@graph")
        );
    }

    @Test
    public void whenGroupOfSeveralEntities_thenNoStructuredData()
    throws Exception
    {
        String path = "/group?clanId=" + clanId + "&characterId=1";
        assertNull(page(path, 200).structuredData());
    }

    /**
     * @return path, theme cookie (null: none), body theme, the light and the
     * dark stylesheet's media ("": all, null: no such stylesheet)
     */
    public static Stream<Arguments> themes()
    {
        String light = "(prefers-color-scheme: light)";
        String dark = "(prefers-color-scheme: dark)";
        // the app shell and a server page
        return Stream.of("/", "/about").flatMap(path->Stream.of
        (
            Arguments.of(path, null, "device", light, dark),
            Arguments.of(path, "unknown", "device", light, dark),
            Arguments.of(path, "light", "light", "", null),
            Arguments.of(path, "dark", "dark", "", "")
        ));
    }

    private static String stylesheetMedia(String html, String theme)
    {
        String link = find
        (
            Pattern.compile
            (
                "(<link id=\"bootstrap-theme-" + theme + "\"[^>]*>)"
            ),
            html
        );
        if(link == null) return null;
        String media = find(Pattern.compile("media=\"([^\"]*)\""), link);
        return media == null ? "" : media;
    }

    @MethodSource("themes")
    @ParameterizedTest
    public void testTheme
    (
        String path,
        String cookie,
        String theme,
        String lightMedia,
        String darkMedia
    )
    throws Exception
    {
        MockHttpServletRequestBuilder request =
            get(path).accept(MediaType.TEXT_HTML);
        if(cookie != null) request.cookie
        (
            new Cookie(GlobalControllerAdvice.THEME_COOKIE_NAME, cookie)
        );
        String html = mvc.perform(request)
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();

        assertTrue(html.contains("<body class=\"theme-" + theme + "\""));
        assertEquals(lightMedia, stylesheetMedia(html, "light"));
        assertEquals(darkMedia, stylesheetMedia(html, "dark"));
    }

    @Test
    public void whenForgedHost_thenCanonicalOfThePublicUrl()
    throws Exception
    {
        Page page = page
        (
            get("/character/1").header("Host", "evil.example"),
            200
        );

        assertEquals(url("/character/1"), page.canonical());
        assertFalse(page.html().contains("evil.example"));
    }

    @Test
    public void whenAnalyticsConfigured_thenItsScriptQuotesServerValues()
    throws Exception
    {
        String prefix = "com.nephest.battlenet.sc2.google.analytics.";
        MapPropertySource analytics = new MapPropertySource
        (
            "analytics",
            Map.of
            (
                prefix + "url", "https://analytics.example/gtag.js",
                prefix + "id", "G-TEST"
            )
        );
        String script;
        environment.getPropertySources().addFirst(analytics);
        try
        {
            script = find(ANALYTICS_SCRIPT, page("/ladder", 200).html());
        }
        finally
        {
            environment.getPropertySources().remove(analytics.getName());
        }

        assertNotNull(script);
        assertTrue(script.contains("gtag('config', 'G-TEST');"));
        // Without quotes it's a syntax error, the browser drops the script.
        assertTrue(script.contains("'" + AppPage.PAGE_SHOWN_EVENT + "',"));
    }

}
