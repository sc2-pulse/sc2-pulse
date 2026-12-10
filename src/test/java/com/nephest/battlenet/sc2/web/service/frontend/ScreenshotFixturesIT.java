// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.net.GlobalControllerAdvice;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.model.util.TestDbInitializer;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.util.UriComponents;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

/**
 * Records the page shells and API responses the backend-less Playwright
 * screenshot tests are served from (src/main/frontend/test/screenshots).
 * <p>
 * Every run renders the shells and requests every API URL, so the list stays
 * valid. Files are only written with {@value #RECORD_COMMAND}. They are
 * local only (git-ignored, like the screenshot baselines). Recorded data has
 * real timestamps, the screenshot tests pin the browser clock to
 * {@code recordedAt}. Re-record only when all screenshot tests pass, then
 * recapture every baseline.
 * </p>
 */
@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "default"})
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class ScreenshotFixturesIT
{

    public static final Path FIXTURES_DIRECTORY =
        Path.of(".screenshot-baselines/fixtures");
    public static final Path FIXTURES_FILE =
        FIXTURES_DIRECTORY.resolve("fixtures.json");
    public static final Path SHELLS_DIRECTORY =
        FIXTURES_DIRECTORY.resolve("shells");
    public static final String RECORD_PROPERTY = "screenshot.fixtures.record";
    public static final String RECORD_COMMAND =
        "mvn verify -Dit.test=ScreenshotFixturesIT -D"
            + RECORD_PROPERTY + "=true";
    /*
        The harness replaces this marker with the entry tags of the current
        Vite build, recorded hashed file names would go stale on every build.
     */
    public static final String VITE_ENTRY_MARKER =
        "<!--screenshot-fixture:vite-entry-->";
    public static final List<String> THEMES = List.of("light", "dark");
    public static final List<Shell> SHELLS = List.of
    (
        new Shell("/", "home"),
        new Shell("/team/history", "team-history"),
        new Shell("/about", "about"),
        new Shell("/contacts", "contacts"),
        new Shell("/privacy-policy", "privacy-policy"),
        new Shell("/terms-of-service", "terms-of-service")
    );

    private static final Pattern VITE_LINK = Pattern.compile
    (
        "[ \\t]*<link[^>]*href=\""
            + Pattern.quote(ViteManifest.BASE_PATH)
            + "[^\"]*\"[^>]*>\\R?"
    );
    private static final Pattern VITE_SCRIPT = Pattern.compile
    (
        "<script[^>]*src=\""
            + Pattern.quote(ViteManifest.BASE_PATH)
            + "[^\"]*\"[^>]*></script>"
    );
    private static final ObjectMapper FIXTURE_MAPPER = new ObjectMapper()
        .findAndRegisterModules()
        .enable(SerializationFeature.INDENT_OUTPUT)
        .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private TestDbInitializer testDbInitializer;

    @Autowired
    private FrontendRuntimeConfigService frontendRuntimeConfigService;

    public record Shell(String path, String name)
    {

        public String fileName(String theme)
        {
            return name + "." + theme + ".html";
        }

    }

    public record ShellFixture(String path, String theme, String file)
    {}

    public record ApiFixture
    (
        String method,
        String path,
        Map<String, List<String>> query,
        int status,
        String contentType,
        Object body
    )
    {}

    public record Fixtures
    (
        OffsetDateTime recordedAt,
        List<ShellFixture> shells,
        List<ApiFixture> api
    )
    {}

    /**
     * API GETs the screenshot tests may make. The harness fails on any other
     * {@code /api/**} call and names it; add it here and re-record.
     *
     * @param recordedAt the recording instant, for URLs the frontend derives
     * from the current time
     * @return URLs relative to the context path
     */
    private List<String> apiUrls(OffsetDateTime recordedAt)
    {
        String version = frontendRuntimeConfigService.getConfig()
            .applicationVersion();
        String ladderFilter = "season=1&queue=LOTV_1V1&teamType=ARRANGED"
            + "&region=US&region=EU&region=KR&region=CN"
            + "&league=BRONZE&league=SILVER&league=GOLD&league=PLATINUM"
            + "&league=DIAMOND&league=MASTER&league=GRANDMASTER";
        List<String> urls = new ArrayList<>(List.of
        (
            "/api/seasons?v=" + version,
            "/api/teams?" + ladderFilter + "&sort=-rating",
            "/api/tier-thresholds?" + ladderFilter,
            "/api/stats/activity?" + ladderFilter,
            "/api/stats/player-base?queue=LOTV_1V1&teamType=ARRANGED",
            "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU,KR,CN"
                + "/BRONZE,SILVER,GOLD,PLATINUM,DIAMOND,MASTER,GRANDMASTER",
            "/api/stats/balance-reports?season=1&queue=LOTV_1V1"
                + "&teamType=ARRANGED&league=MASTER&tier=FIRST"
                + "&crossTier=false&race=TERRAN&race=PROTOSS&race=ZERG",
            "/api/stats/balance-reports?season=1&queue=LOTV_1V1"
                + "&teamType=ARRANGED&league=GRANDMASTER&tier=FIRST"
                + "&crossTier=false&race=TERRAN&race=PROTOSS&race=ZERG",
            "/api/characters?characterId=1",
            "/api/characters?accountId=1",
            "/api/characters?clanId=1",
            "/api/character-teams?characterId=1&season=1",
            "/api/character-teams?clanId=1&queue=LOTV_1V1&season=1",
            "/api/character-matches?characterId=1",
            "/api/character-matches?clanId=1",
            "/api/character-links?characterId=1",
            "/api/clan-histories?clanId=1",
            "/api/character/report/list/1",
            // team history link of the first ladder team
            "/api/teams?teamLegacyUid=" + FIRST_LADDER_TEAM + "&last=true",
            "/api/characters?query=character",
            "/api/entities?characterId=1",
            "/api/entities?clanId=1",
            "/api/versus/common?clan1=1&clan2=2",
            "/api/season/state/1578009600000/WEEK",
            "/api/clans?activeMembersMin=&activeMembersMax="
                + "&avgRatingMin=&avgRatingMax="
                + "&gamesPerActiveMemberPerDayMin="
                + "&gamesPerActiveMemberPerDayMax="
                + "&region=&tagOrName=&sort=-activeMembers",
            // the legacy team search form sends its sort as a second "wins"
            "/api/teams?queue=LOTV_1V1&league=BRONZE&race=&region=&rating="
                + "&wins=&wins=lastPlayedTimestamp&recent=true",
            "/api/streams?service=UNKNOWN&sort=-rating&identifiedOnly=false"
                + "&race=TERRAN&race=PROTOSS&race=ZERG&race=RANDOM"
                + "&teamFormat=_1V1&teamFormat=_2V2&teamFormat=_3V3"
                + "&teamFormat=_4V4&teamFormat=ARCHON&lax=true",
            "/api/streams?service=UNKNOWN&sort=-topPercentRegion"
                + "&identifiedOnly=true"
                + "&race=TERRAN&race=PROTOSS&race=ZERG&race=RANDOM"
                + "&language=en-US"
                + "&teamFormat=_1V1&teamFormat=_2V2&teamFormat=_3V3"
                + "&teamFormat=_4V4&teamFormat=ARCHON"
                + "&limitPlayer=5&lax=false"
        ));
        urls.addAll(teamHistoryUrls(CHARACTER_TEAMS));
        urls.addAll(teamHistoryUrls("teamLegacyUid=" + FIRST_LADDER_TEAM));
        return urls;
    }

    // team history charts and summaries (character MMR tab, team history page)
    private static List<String> teamHistoryUrls(String teamLegacyUids)
    {
        return List.of
        (
            "/api/teams?" + teamLegacyUids + "&seasonMin=1",
            "/api/team-histories?" + teamLegacyUids
                + "&history=TIMESTAMP&history=RATING",
            "/api/team-history-summaries?" + teamLegacyUids
                + "&summary=GAMES&summary=RATING_LAST&summary=RATING_AVG"
                + "&summary=RATING_MAX&summary=REGION_RANK_LAST"
                + "&summary=REGION_TEAM_COUNT_LAST"
        );
    }

    /*
        API GETs that return 404 for the test data, the frontend treats it as
        "no data".
     */
    private static final String FIRST_LADDER_TEAM = "201-0-5-1.2790.4";
    private static final String CHARACTER_TEAMS = "teamLegacyUid=201-0-1-1.0.1"
        + "&teamLegacyUid=201-0-1-1.0.2&teamLegacyUid=201-0-1-1.0.3"
        + "&teamLegacyUid=201-0-1-1.0.4";

    private static final List<String> NOT_FOUND_API_URLS = List.of
    (
        "/api/account/1/linked/external/account",
        // reports of no characters: the character view without linked ones
        "/api/character/report/list/"
    );

    @Test
    public void recordFixtures()
    throws Exception
    {
        testDbInitializer.setupData();
        // Data timestamps come from NOW() during the setup.
        OffsetDateTime recordedAt = SC2Pulse.offsetDateTime();

        Map<String, String> shellFiles = new TreeMap<>();
        List<ShellFixture> shells = new ArrayList<>();
        for(Shell shell : SHELLS)
            for(String theme : THEMES)
            {
                String file = shell.fileName(theme);
                shellFiles.put(file, renderShell(shell.path(), theme));
                shells.add(new ShellFixture(shell.path(), theme, file));
            }

        List<ApiFixture> api = new ArrayList<>();
        for(String url : apiUrls(recordedAt)) api.add(recordApi(url, 200));
        for(String url : NOT_FOUND_API_URLS) api.add(recordApi(url, 404));

        if(Boolean.getBoolean(RECORD_PROPERTY))
            write(new Fixtures(recordedAt, shells, api), shellFiles);
    }

    private String renderShell(String path, String theme)
    throws Exception
    {
        MockHttpServletResponse response = mvc.perform
        (
            get(path)
                .cookie
                (
                    new Cookie(GlobalControllerAdvice.THEME_COOKIE_NAME, theme)
                )
        )
            .andReturn()
            .getResponse();
        assertEquals(200, response.getStatus(), path);
        return replaceViteEntry
        (
            path,
            response.getContentAsString(StandardCharsets.UTF_8)
        );
    }

    private static String replaceViteEntry(String path, String html)
    {
        Matcher scripts = VITE_SCRIPT.matcher(html);
        assertEquals
        (
            1,
            scripts.results().count(),
            path + ": expected exactly one Vite entry script"
        );
        String withMarker = VITE_SCRIPT.matcher(html)
            .replaceFirst(Matcher.quoteReplacement(VITE_ENTRY_MARKER));
        return VITE_LINK.matcher(withMarker).replaceAll("");
    }

    private ApiFixture recordApi(String url, int expectedStatus)
    throws Exception
    {
        URI uri = URI.create(url);
        MvcResult result = mvc.perform(get(uri)).andReturn();
        // Async (e.g. streaming) response bodies come with asyncDispatch.
        MockHttpServletResponse response = result.getRequest().isAsyncStarted()
            ? mvc.perform(asyncDispatch(result)).andReturn().getResponse()
            : result.getResponse();
        assertEquals(expectedStatus, response.getStatus(), url);

        String contentType = response.getContentType();
        String content = response.getContentAsString(StandardCharsets.UTF_8);
        Object body = contentType != null
            && MediaType.parseMediaType(contentType)
                .isCompatibleWith(MediaType.APPLICATION_JSON)
            && !content.isEmpty()
                ? FIXTURE_MAPPER.readValue(content, JsonNode.class)
                : content;
        return new ApiFixture
        (
            "GET",
            uri.getRawPath(),
            decodedQuery(uri),
            response.getStatus(),
            contentType,
            body
        );
    }

    private static Map<String, List<String>> decodedQuery(URI uri)
    {
        UriComponents components = UriComponentsBuilder.fromUri(uri).build();
        Map<String, List<String>> query = new TreeMap<>();
        components.getQueryParams().forEach((name, values)->query.put
        (
            UriUtils.decode(name, StandardCharsets.UTF_8),
            values.stream()
                .map(value->value == null
                    ? ""
                    : UriUtils.decode(value, StandardCharsets.UTF_8))
                .toList()
        ));
        return query;
    }

    private static void write
    (
        Fixtures fixtures,
        Map<String, String> shellFiles
    )
    throws IOException
    {
        Files.createDirectories(SHELLS_DIRECTORY);
        try(var stale = Files.list(SHELLS_DIRECTORY))
        {
            for(Path file : stale.toList()) Files.delete(file);
        }
        for(Map.Entry<String, String> shell : shellFiles.entrySet())
            Files.writeString
            (
                SHELLS_DIRECTORY.resolve(shell.getKey()),
                shell.getValue(),
                StandardCharsets.UTF_8
            );
        Files.writeString
        (
            FIXTURES_FILE,
            FIXTURE_MAPPER.writeValueAsString(fixtures) + "\n",
            StandardCharsets.UTF_8
        );
    }

}
