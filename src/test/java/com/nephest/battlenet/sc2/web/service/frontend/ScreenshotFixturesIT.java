// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.asyncDispatch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.net.GlobalControllerAdvice;
import com.nephest.battlenet.sc2.config.security.AccountSecurityContextFactory;
import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.config.security.WithBlizzardMockUser;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Race;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.SocialMedia;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.inner.TeamLegacyUid;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.model.util.TestDbInitializer;
import com.nephest.battlenet.sc2.util.wrapper.ThreadLocalRandomSupplier;
import com.nephest.battlenet.sc2.web.service.community.CommunityService;
import com.nephest.battlenet.sc2.web.service.community.PrimaryVideoStreamSupplier;
import com.nephest.battlenet.sc2.web.service.community.SecondaryVideoStreamSupplier;
import com.nephest.battlenet.sc2.web.service.community.VideoStream;
import com.nephest.battlenet.sc2.web.service.community.VideoStreamImpl;
import com.nephest.battlenet.sc2.web.service.community.VideoStreamSupplier;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.web.util.UriComponents;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;
import reactor.core.publisher.Flux;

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
 * <p>
 * {@value #RECORD_SHELLS_COMMAND} re-renders only the shells and keeps the
 * recorded API data and {@code recordedAt}: a migrated feature's template
 * change can then be compared to the existing baselines. Shells are
 * reproducible: random choices (sponsor ads, supporters) use a fixed seed,
 * the CSRF token is replaced by a constant, and the next report update, which
 * depends on the current time, stays the previously recorded one.
 * </p>
 */
@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@ActiveProfiles({"dev", "default"})
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
@Import
(
    {
        ScreenshotFixturesIT.FixedRandomConfig.class,
        ScreenshotFixturesIT.FixedStreamConfig.class
    }
)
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
    public static final String RECORD_SHELLS_COMMAND =
        "mvn verify -Dit.test=ScreenshotFixturesIT -D"
            + RECORD_PROPERTY + "=shells";
    public static final long RANDOM_SEED = 1;
    public static final String CSRF_TOKEN = "screenshot-fixture-csrf-token";
    // FrontendCharacterReportInfo#nextUpdate in the runtime config
    private static final Pattern NEXT_REPORT_UPDATE =
        Pattern.compile("\"nextUpdate\":\"[^\"]*\"");
    /*
        The harness replaces this marker with the entry tags of the current
        Vite build, recorded hashed file names would go stale on every build.
     */
    public static final String VITE_ENTRY_MARKER =
        "<!--screenshot-fixture:vite-entry-->";
    public static final List<String> THEMES = List.of("light", "dark");
    /*
        The signed-in users, the shells of their pages are rendered for them
        too: a USER (TestDbInitializer#SIGNED_IN_ACCOUNT_ID) and a MODERATOR
        and REVEALER (TestDbInitializer#STAFF_ACCOUNT_ID) for every role-gated
        view.
     */
    public static final String SIGNED_IN_USER = "user";
    public static final String STAFF_USER = "staff";
    /*
        A character of a streamer the signed-in user follows (NovaStrike),
        its view shows the unfollow button.
     */
    public static final long FOLLOWED_CHARACTER_ID =
        TestDbInitializer.STREAMERS.get(1).accountId();
    /*
        A character that isn't revealed, the reveal view offers to reveal it
        (a revealed one offers to unlink). The staff user revealed and
        unlinked its account, 1v1 character ids match account ids.
     */
    public static final long REVEAL_CHARACTER_ID =
        TestDbInitializer.REVEAL_LOG_ACCOUNT_ID;
    // the legacy reveal view's log page size
    public static final int REVEAL_LOG_PAGE_SIZE = 30;
    public static final Set<String> REVEAL_LOG_ENTITY_PARAMETERS =
        Set.of("characterId", "accountId", "proPlayerId", "clanId");
    // "/" is the app shell of every app route: the harness serves it for all
    public static final List<Shell> SIGNED_IN_SHELLS =
        List.of(new Shell("/", "app"));
    public static final List<Shell> SHELLS = List.of
    (
        new Shell("/", "app"),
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
    private static final Pattern CSRF_INPUT_VALUE =
        Pattern.compile("(name=\"_csrf\" value=\")[^\"]*(\")");
    private static final ObjectMapper FIXTURE_MAPPER = new ObjectMapper()
        .findAndRegisterModules()
        .enable(SerializationFeature.INDENT_OUTPUT)
        .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Autowired
    private MockMvc mvc;

    @Autowired
    private AccountDAO accountDAO;

    @Autowired
    private TestDbInitializer testDbInitializer;

    @Autowired
    private FrontendRuntimeConfigService frontendRuntimeConfigService;

    public enum RecordMode
    {
        NONE, ALL, SHELLS;

        public static RecordMode fromProperty(String value)
        {
            if(value == null || value.isEmpty() || value.equals("false"))
                return NONE;
            return switch(value)
            {
                case "true" -> ALL;
                case "shells" -> SHELLS;
                default -> throw new IllegalArgumentException
                (
                    "Invalid " + RECORD_PROPERTY + ": " + value
                        + ", expected true or shells"
                );
            };
        }

    }

    /*
        Not a stereotype: AllTestConfig scanning must not pick it up for
        other tests. A fresh generator per call makes every random choice
        independent of the rendering order.
     */
    public static class FixedRandomConfig
    {

        @Bean
        @Primary
        public ThreadLocalRandomSupplier fixedRandomSupplier()
        {
            return ()->new Random(RANDOM_SEED);
        }

    }

    /*
        Replaces the empty test stream suppliers: Twitch and Bilibili streams
        of the TestDbInitializer streamers and of unidentified streamers.
        Images are data URLs, the screenshot tests block other origins.
     */
    public static class FixedStreamConfig
    {

        public static final List<String> COLORS = List.of
        (
            "#3a6ea5", "#a5533a", "#3aa56e", "#7a3aa5", "#a59a3a",
            "#3a9aa5", "#a53a7a", "#5a5a5a", "#6ea53a"
        );

        @Bean
        public static BeanPostProcessor fixedStreamSuppliers()
        {
            return new BeanPostProcessor()
            {
                @Override
                public Object postProcessAfterInitialization
                (
                    Object bean,
                    String beanName
                )
                {
                    if(bean instanceof PrimaryVideoStreamSupplier)
                        return new FixedVideoStreamSupplier
                        (
                            SocialMedia.TWITCH,
                            streams(SocialMedia.TWITCH)
                        );
                    if(bean instanceof SecondaryVideoStreamSupplier)
                        return new FixedVideoStreamSupplier
                        (
                            SocialMedia.BILIBILI,
                            streams(SocialMedia.BILIBILI)
                        );
                    return bean;
                }
            };
        }

        private static List<VideoStream> streams(SocialMedia service)
        {
            List<VideoStream> streams = List.of
            (
                stream
                (
                    "twitch-kestrel", "Kestrel",
                    "Coaching from bronze: replay reviews and viewer games",
                    "en", 1310
                ),
                stream
                (
                    "twitch-novastrike", "NovaStrike",
                    "GM ladder grind, road to 5.6k", "en", 2450
                ),
                stream
                (
                    "twitch-ruinwalker", "Ruinwalker",
                    "Turniervorbereitung | !zeitplan", "de", 640
                ),
                stream
                (
                    "twitch-haneul", "Haneul", "그랜드마스터 래더", "ko", 920
                ),
                stream
                (
                    "twitch-marrow", "Marrow",
                    "A very long stream title that keeps going to check how"
                        + " the stream cards wrap or truncate long titles in"
                        + " narrow columns",
                    "en", 410
                ),
                stream
                (
                    "twitch-driftwood", "Driftwood",
                    "Casting community tournament games", "en", 180
                ),
                stream
                (
                    "twitch-quiet-hours", "quiet_hours",
                    "chill 2v2 with friends", "en", 85
                ),
                stream
                (
                    "bilibili-laobing", "Laobing", "宗师天梯 冲分直播", "zh",
                    3800
                ),
                stream
                (
                    "bilibili-casual", "随便玩玩", "休闲局 欢迎来看", "zh", 150
                )
            );
            return streams.stream()
                .filter(stream->stream.getService() == service)
                .toList();
        }

        private static VideoStream stream
        (
            String userId,
            String userName,
            String title,
            String language,
            int viewerCount
        )
        {
            SocialMedia service = userId.startsWith("bilibili-")
                ? SocialMedia.BILIBILI
                : SocialMedia.TWITCH;
            String color = COLORS.get
            (
                Math.floorMod(userId.hashCode(), COLORS.size())
            );
            return new VideoStreamImpl
            (
                service,
                userId + "-stream",
                userId,
                userName,
                title,
                Locale.forLanguageTag(language),
                service.getBaseUserUrl() + "/" + userId,
                svgDataUrl
                (
                    CommunityService.STREAM_PROFILE_IMAGE_WIDTH,
                    CommunityService.STREAM_PROFILE_IMAGE_HEIGHT,
                    color
                ),
                svgDataUrl
                (
                    CommunityService.STREAM_THUMBNAIL_TARGET_WIDTH,
                    CommunityService.STREAM_THUMBNAIL_TARGET_HEIGHT,
                    color
                ),
                viewerCount
            );
        }

        private static String svgDataUrl(int width, int height, String color)
        {
            String svg = "<svg xmlns=\"http://www.w3.org/2000/svg\""
                + " width=\"" + width + "\" height=\"" + height + "\">"
                + "<rect width=\"100%\" height=\"100%\" fill=\"" + color
                + "\"/></svg>";
            return "data:image/svg+xml;base64," + Base64.getEncoder()
                .encodeToString(svg.getBytes(StandardCharsets.UTF_8));
        }

    }

    public record FixedVideoStreamSupplier
    (
        SocialMedia service,
        List<VideoStream> streams
    )
    implements VideoStreamSupplier
    {

        @Override
        public SocialMedia getService()
        {
            return service;
        }

        @Override
        public Flux<VideoStream> getStreams()
        {
            return Flux.fromIterable(streams);
        }

    }

    public record Shell(String path, String name)
    {

        /**
         * @param user the signed-in user, null for an anonymous visitor
         */
        public String fileName(String theme, String user)
        {
            return name + (user == null ? "" : "." + user)
                + "." + theme + ".html";
        }

    }

    /**
     * @param user the signed-in user, null for an anonymous visitor
     */
    public record ShellFixture
    (
        String path,
        String theme,
        String user,
        String file
    )
    {}

    /**
     * A signed-in user of the recorded pages.
     *
     * @param name the harness' name of the user
     */
    public record SignedInUser(String name, Authentication authentication)
    {}

    /**
     * @param user the signed-in user, null for an anonymous visitor
     */
    public record ApiFixture
    (
        String method,
        String path,
        Map<String, List<String>> query,
        String user,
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
        String regions = "&region=US&region=EU&region=KR&region=CN";
        String leagues = "&league=BRONZE&league=SILVER&league=GOLD"
            + "&league=PLATINUM&league=DIAMOND&league=MASTER"
            + "&league=GRANDMASTER";
        String queue = "queue=LOTV_1V1&teamType=ARRANGED";
        String streamServices = "service=TWITCH&service=BILIBILI";
        String ladderFilter = "season=1&" + queue + regions + leagues;
        String balanceReport = "/api/stats/balance-reports?season=1&" + queue
            + regions
            + "&crossTier=false&race=TERRAN&race=PROTOSS&race=ZERG";
        List<String> urls = new ArrayList<>(List.of
        (
            "/api/seasons?v=" + version,
            "/api/tier-thresholds?" + ladderFilter,
            "/api/stats/activity?" + queue + regions + leagues,
            "/api/stats/player-base?" + queue,
            "/api/ladder/stats/league/1/LOTV_1V1/ARRANGED/US,EU,KR,CN"
                + "/BRONZE,SILVER,GOLD,PLATINUM,DIAMOND,MASTER,GRANDMASTER",
            balanceReport + "&league=MASTER&tier=FIRST",
            balanceReport + "&league=GRANDMASTER&tier=FIRST",
            "/api/characters?characterId=1",
            "/api/characters?accountId=1",
            "/api/characters?clanId=1",
            // the first character is a pro player
            "/api/characters?proPlayerId=1",
            "/api/entities?proPlayerId=1",
            "/api/character-teams?characterId=1&season=1",
            "/api/character-teams?clanId=1&queue=LOTV_1V1&season=1",
            "/api/character-matches?characterId=1",
            "/api/character-matches?clanId=1",
            "/api/character-links?characterId=1",
            // the moderators of the character report form
            "/api/user/mods/tags",
            "/api/clan-histories?clanId=1",
            "/api/character/report/list/1",
            // team history link of the first ladder team
            "/api/teams?teamLegacyUid=" + FIRST_LADDER_TEAM + "&last=true",
            // a streamer: a few characters, the result fits a screenshot
            "/api/characters?query=NovaStrike",
            "/api/entities?characterId=1",
            "/api/entities?clanId=1",
            "/api/entities?accountId=1",
            // the group links tab of the first character (ReplayStats)
            "/api/character-links?type=REPLAY_STATS&characterId=1",
            "/api/versus/common?clan1=1&clan2=2",
            // the reveal view's revealer and pro player lists
            "/api/user/role/REVEALER",
            "/api/revealed/players",
            // a platinum team of the first clan vs the second clan, 1v1
            "/api/versus/common?team1=" + FIRST_CLAN_VERSUS_TEAM
                + "&clan2=2&type=_1V1",
            "/api/season/state/1578009600000/WEEK",
            "/api/maps?season=1&teamFormat=_1V1",
            "/api/clans?activeMembersMin=&activeMembersMax="
                + "&avgRatingMin=&avgRatingMax="
                + "&gamesPerActiveMemberPerDayMin="
                + "&gamesPerActiveMemberPerDayMax="
                + "&region=&tagOrName=&sort=-activeMembers",
            // the React clan search sends only filled filters
            "/api/clans?sort=-activeMembers",
            // the legacy team search form sends its sort as a second "wins"
            "/api/teams?queue=LOTV_1V1&league=BRONZE&race=&region=&rating="
                + "&wins=&wins=lastPlayedTimestamp&recent=true",
            // the React team search sends only filled fields
            "/api/teams?queue=LOTV_1V1&league=BRONZE&recent=true",
            "/api/streams?" + streamServices
                + "&sort=-rating&identifiedOnly=false"
                + "&race=TERRAN&race=PROTOSS&race=ZERG&race=RANDOM"
                + "&teamFormat=_1V1&teamFormat=_2V2&teamFormat=_3V3"
                + "&teamFormat=_4V4&teamFormat=ARCHON&lax=true",
            "/api/streams?" + streamServices
                + "&sort=-topPercentRegion&identifiedOnly=true"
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
    // team 121, its versus matches vs the second clan are seeded
    private static final String FIRST_CLAN_VERSUS_TEAM = "201-0-1-1.1200.4";
    private static final String CHARACTER_TEAMS = "teamLegacyUid=201-0-1-1.0.1"
        + "&teamLegacyUid=201-0-1-1.0.2&teamLegacyUid=201-0-1-1.0.3"
        + "&teamLegacyUid=201-0-1-1.0.4";

    /*
        The ladder's first page, the recorder follows its "after" cursors
        (the pagination's next page) to the last page.
     */
    private static final String LADDER_FILTER = "season=1"
        + "&queue=LOTV_1V1&teamType=ARRANGED"
        + "&region=US&region=EU&region=KR&region=CN"
        + "&league=BRONZE&league=SILVER&league=GOLD&league=PLATINUM"
        + "&league=DIAMOND&league=MASTER&league=GRANDMASTER";
    private static final String LADDER_URL =
        "/api/teams?" + LADDER_FILTER + "&sort=-rating";

    /*
        API responses that depend on the signed-in user, recorded as that
        user. Its pages' other requests are answered by the anonymous
        fixtures.
     */
    private static final List<String> SIGNED_IN_API_URLS = List.of
    (
        "/api/my/following/ladder?" + LADDER_FILTER,
        // only staff sees reports that aren't confirmed
        "/api/character/report/list/1",
        // the moderators' reports tab of the personal section
        "/api/character/report/list"
    );

    /*
        First pages of the VOD search, the recorder follows their "after"
        cursors ("More matches") to the last page.
     */
    private static final List<String> VOD_SEARCH_URLS = List.of
    (
        // the legacy form sends every field, empty ones too
        "/api/matches?race=&raceVersus=&ratingMin=&ratingMax="
            + "&durationMin=&durationMax=&mapId=&vod=",
        // the React form sends only filled fields
        "/api/matches?vod=true"
    );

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
                String file = shell.fileName(theme, null);
                shellFiles.put(file, renderShell(shell.path(), theme, null));
                shells.add(new ShellFixture(shell.path(), theme, null, file));
            }
        List<SignedInUser> users = signedInUsers();
        for(SignedInUser user : users)
            for(Shell shell : SIGNED_IN_SHELLS)
                for(String theme : THEMES)
                {
                    String file = shell.fileName(theme, user.name());
                    shellFiles.put
                    (
                        file,
                        renderShell(shell.path(), theme, user)
                    );
                    shells.add
                    (
                        new ShellFixture(shell.path(), theme, user.name(), file)
                    );
                }

        List<ApiFixture> api = new ArrayList<>();
        for(String url : apiUrls(recordedAt)) api.add(recordApi(url, 200));
        api.addAll(recordCursorPages(LADDER_URL));
        for(String url : VOD_SEARCH_URLS) api.addAll(recordCursorPages(url));
        for(String url : NOT_FOUND_API_URLS) api.add(recordApi(url, 404));
        api.addAll(recordCharacter(FOLLOWED_CHARACTER_ID));
        api.addAll(recordCharacter(REVEAL_CHARACTER_ID));
        for(SignedInUser user : users)
            for(String url : SIGNED_IN_API_URLS)
                api.add(recordApi(url, 200, user));
        api.addAll(recordRevealLog(users.stream()
            .filter(user->user.name().equals(STAFF_USER))
            .findAny()
            .orElseThrow()));

        switch(RecordMode.fromProperty(System.getProperty(RECORD_PROPERTY)))
        {
            case ALL ->
            {
                writeShells(shellFiles);
                writeFixtures
                (
                    FIXTURE_MAPPER.valueToTree
                    (
                        new Fixtures(recordedAt, shells, api)
                    )
                );
            }
            case SHELLS -> writeShellsOnly(shells, shellFiles);
            case NONE -> {}
        }
    }

    private String renderShell(String path, String theme, SignedInUser user)
    throws Exception
    {
        MockHttpServletResponse response = mvc.perform
        (
            signedIn(get(path), user)
                .cookie
                (
                    new Cookie(GlobalControllerAdvice.THEME_COOKIE_NAME, theme)
                )
        )
            .andReturn()
            .getResponse();
        assertEquals(200, response.getStatus(), path);
        String html = replaceViteEntry
        (
            path,
            response.getContentAsString(StandardCharsets.UTF_8)
        );
        return CSRF_INPUT_VALUE.matcher(html)
            .replaceAll("$1" + Matcher.quoteReplacement(CSRF_TOKEN) + "$2");
    }

    private static String replaceViteEntry(String path, String html)
    {
        // Only the app shell loads the app; server pages load no JS.
        long expectedEntries = path.equals("/") ? 1 : 0;
        Matcher scripts = VITE_SCRIPT.matcher(html);
        assertEquals
        (
            expectedEntries,
            scripts.results().count(),
            path + ": unexpected Vite entry script count"
        );
        String withMarker = VITE_SCRIPT.matcher(html)
            .replaceFirst(Matcher.quoteReplacement(VITE_ENTRY_MARKER));
        return VITE_LINK.matcher(withMarker).replaceAll("");
    }

    // The page and every next page, by the "after" cursor of the previous one.
    private List<ApiFixture> recordCursorPages(String firstPageUrl)
    throws Exception
    {
        List<ApiFixture> pages = new ArrayList<>();
        ApiFixture page = recordApi(firstPageUrl, 200);
        pages.add(page);
        while(true)
        {
            JsonNode body = (JsonNode) page.body();
            JsonNode after = body.path("navigation").path("after");
            if(after.isNull() || after.isMissingNode()
                || body.path("result").isEmpty()) break;

            page = recordApi
            (
                firstPageUrl + "&after="
                    + URLEncoder.encode(after.asText(), StandardCharsets.UTF_8),
                200
            );
            pages.add(page);
        }
        return pages;
    }

    /*
        The character view with its default (MMR) tab: the character, its
        linked characters and their reports, and the MMR history of its 1v1
        teams of every race.
     */
    private List<ApiFixture> recordCharacter(long characterId)
    throws Exception
    {
        ApiFixture characterFixture =
            recordApi("/api/characters?characterId=" + characterId, 200);
        JsonNode members =
            ((JsonNode) characterFixture.body()).path(0).path("members");
        JsonNode character = members.path("character");
        assertEquals(characterId, character.path("id").asLong());
        // linked characters: the pro player's or the account's
        long proPlayerId = members.path("proId").asLong();
        String linkedCharacters = proPlayerId > 0
            ? "proPlayerId=" + proPlayerId
            : "accountId=" + character.path("accountId").asLong();
        String legacyUids = Arrays.stream(Race.values())
            .map(race->"teamLegacyUid=" + new TeamLegacyUid
            (
                QueueType.LOTV_1V1,
                TeamType.ARRANGED,
                Region.valueOf(character.path("region").asText()),
                character.path("realm").asInt() + "."
                    + character.path("battlenetId").asLong() + "."
                    + race.getId()
            ).toPulseString())
            .collect(Collectors.joining("&"));

        List<ApiFixture> fixtures = new ArrayList<>();
        fixtures.add(characterFixture);
        fixtures.add
        (
            recordApi("/api/characters?" + linkedCharacters, 200)
        );
        fixtures.add
        (
            recordApi("/api/character/report/list/" + characterId, 200)
        );
        for(String url : teamHistoryUrls(legacyUids))
            fixtures.add(recordApi(url, 200));
        return fixtures;
    }

    /*
        The reveal view's revealer log (REVEALER only, recorded as the staff
        user): the revealed first character's blame entry, the first page of
        the staff user's entries (the default filter), the entities the page
        names (anyone may request them) and the empty page after it.
     */
    private List<ApiFixture> recordRevealLog(SignedInUser staff)
    throws Exception
    {
        String log = "/api/reveal/log?limit=" + REVEAL_LOG_PAGE_SIZE;
        List<ApiFixture> fixtures = new ArrayList<>();
        fixtures.add(recordApi
        (
            log + "&accountId=" + TestDbInitializer.SIGNED_IN_ACCOUNT_ID
                + "&action=INSERT",
            200,
            staff
        ));
        String firstPageUrl = log + "&excludeSystemAuthor=true";
        ApiFixture firstPage = recordApi(firstPageUrl, 200, staff);
        fixtures.add(firstPage);
        JsonNode entries = ((JsonNode) firstPage.body()).path("result");
        assertTrue(entries.size() > 0, "Revealer log entries not found");
        fixtures.add
        (
            recordApi("/api/entities?" + revealLogEntities(entries), 200)
        );
        JsonNode last = entries.get(entries.size() - 1);
        fixtures.add(recordApi
        (
            firstPageUrl
                + "&idCursor=" + last.path("id").asLong()
                + "&createdCursor=" + URLEncoder.encode
                (
                    last.path("created").asText(),
                    StandardCharsets.UTF_8
                ),
            404,
            staff
        ));
        return fixtures;
    }

    // Legacy RevealUtil.fillLogModel: the ids in the entries' data, authors.
    private static String revealLogEntities(JsonNode entries)
    throws IOException
    {
        Map<String, Set<Long>> ids = new LinkedHashMap<>();
        for(JsonNode entry : entries)
        {
            JsonNode data =
                FIXTURE_MAPPER.readTree(entry.path("data").asText());
            for(Iterator<String> it = data.fieldNames(); it.hasNext();)
            {
                String key = it.next();
                if(!key.endsWith("_id")) continue;

                String parameter = snakeCaseToCamelCase(key);
                if(REVEAL_LOG_ENTITY_PARAMETERS.contains(parameter))
                    ids.computeIfAbsent(parameter, k->new LinkedHashSet<>())
                        .add(data.path(key).asLong());
            }
            if(entry.hasNonNull("authorAccountId"))
                ids.computeIfAbsent("accountId", k->new LinkedHashSet<>())
                    .add(entry.path("authorAccountId").asLong());
        }
        return ids.entrySet().stream()
            .flatMap(param->param.getValue().stream()
                .map(id->param.getKey() + "=" + id))
            .collect(Collectors.joining("&"));
    }

    private static String snakeCaseToCamelCase(String snakeCase)
    {
        String[] words = snakeCase.split("_");
        StringBuilder camelCase = new StringBuilder(words[0]);
        for(int i = 1; i < words.length; i++)
            camelCase.append(Character.toUpperCase(words[i].charAt(0)))
                .append(words[i].substring(1));
        return camelCase.toString();
    }

    private ApiFixture recordApi(String url, int expectedStatus)
    throws Exception
    {
        return recordApi(url, expectedStatus, null);
    }

    /**
     * @param user the signed-in user, null for an anonymous visitor
     */
    private ApiFixture recordApi
    (
        String url,
        int expectedStatus,
        SignedInUser user
    )
    throws Exception
    {
        URI uri = URI.create(url);
        MvcResult result = mvc.perform(signedIn(get(uri), user)).andReturn();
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
            user == null ? null : user.name(),
            response.getStatus(),
            contentType,
            body
        );
    }

    private static MockHttpServletRequestBuilder signedIn
    (
        MockHttpServletRequestBuilder request,
        SignedInUser user
    )
    {
        return user == null
            ? request
            : request.with(authentication(user.authentication()));
    }

    private List<SignedInUser> signedInUsers()
    {
        return List.of
        (
            signedInUser
            (
                SIGNED_IN_USER,
                TestDbInitializer.SIGNED_IN_ACCOUNT_ID,
                List.of(SC2PulseAuthority.USER)
            ),
            signedInUser
            (
                STAFF_USER,
                TestDbInitializer.STAFF_ACCOUNT_ID,
                List.of
                (
                    SC2PulseAuthority.REVEALER,
                    SC2PulseAuthority.MODERATOR,
                    SC2PulseAuthority.USER
                )
            )
        );
    }

    private SignedInUser signedInUser
    (
        String name,
        long accountId,
        List<SC2PulseAuthority> roles
    )
    {
        Account account = accountDAO.findByIds(Set.of(accountId)).get(0);
        return new SignedInUser
        (
            name,
            AccountSecurityContextFactory.createAuthentication
            (
                account,
                roles,
                account.getId(),
                WithBlizzardMockUser.BLIZZARD_OAUTH_REGISTRATION_ID
            )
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

    /*
        Keeps the recorded API data and recordedAt byte for byte (JSON tree
        round trip), only the shell list is replaced.
     */
    private static void writeShellsOnly
    (
        List<ShellFixture> shells,
        Map<String, String> shellFiles
    )
    throws IOException
    {
        if(!Files.exists(FIXTURES_FILE)) throw new IllegalStateException
        (
            FIXTURES_FILE + " not found. Record everything first with "
                + RECORD_COMMAND
        );
        ObjectNode fixtures = (ObjectNode) FIXTURE_MAPPER.readTree
        (
            Files.readString(FIXTURES_FILE, StandardCharsets.UTF_8)
        );
        fixtures.set("shells", FIXTURE_MAPPER.valueToTree(shells));
        writeShells(keepNextReportUpdate(shellFiles));
        writeFixtures(fixtures);
    }

    private static Map<String, String> keepNextReportUpdate
    (
        Map<String, String> shellFiles
    )
    throws IOException
    {
        String recorded = findRecordedNextReportUpdate();
        if(recorded == null) return shellFiles;

        Map<String, String> result = new TreeMap<>(shellFiles);
        result.replaceAll((file, html)->NEXT_REPORT_UPDATE.matcher(html)
            .replaceAll(Matcher.quoteReplacement(recorded)));
        return result;
    }

    // Only the shells of users who see the reports have it.
    private static String findRecordedNextReportUpdate()
    throws IOException
    {
        if(!Files.exists(SHELLS_DIRECTORY)) return null;
        try(var recorded = Files.list(SHELLS_DIRECTORY))
        {
            for(Path file : recorded.sorted().toList())
            {
                Matcher matcher = NEXT_REPORT_UPDATE.matcher
                (
                    Files.readString(file, StandardCharsets.UTF_8)
                );
                if(matcher.find()) return matcher.group();
            }
        }
        return null;
    }

    private static void writeShells(Map<String, String> shellFiles)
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
    }

    private static void writeFixtures(JsonNode fixtures)
    throws IOException
    {
        Files.writeString
        (
            FIXTURES_FILE,
            FIXTURE_MAPPER.writeValueAsString(fixtures) + "\n",
            StandardCharsets.UTF_8
        );
    }

}
