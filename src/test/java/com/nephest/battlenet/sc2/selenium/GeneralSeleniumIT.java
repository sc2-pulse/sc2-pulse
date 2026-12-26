// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.selenium;

/*
    This test does all UI interactions and searches for any js errors
 */

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.fail;
import static org.openqa.selenium.support.ui.ExpectedConditions.elementToBeClickable;
import static org.openqa.selenium.support.ui.ExpectedConditions.invisibilityOf;
import static org.openqa.selenium.support.ui.ExpectedConditions.invisibilityOfElementLocated;
import static org.openqa.selenium.support.ui.ExpectedConditions.numberOfElementsToBe;
import static org.openqa.selenium.support.ui.ExpectedConditions.presenceOfElementLocated;
import static org.openqa.selenium.support.ui.ExpectedConditions.stalenessOf;
import static org.openqa.selenium.support.ui.ExpectedConditions.textToBe;
import static org.openqa.selenium.support.ui.ExpectedConditions.visibilityOf;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.config.DevProfilesResolver;
import com.nephest.battlenet.sc2.discord.DiscordTest;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardTest;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.util.TestDbInitializer;
import com.nephest.battlenet.sc2.web.util.WebContextUtil;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.openqa.selenium.By;
import org.openqa.selenium.Capabilities;
import org.openqa.selenium.JavascriptExecutor;
import org.openqa.selenium.Keys;
import org.openqa.selenium.MutableCapabilities;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.chrome.ChromeOptions;
import org.openqa.selenium.firefox.FirefoxOptions;
import org.openqa.selenium.interactions.Actions;
import org.openqa.selenium.remote.RemoteWebDriver;
import org.openqa.selenium.support.ui.ExpectedCondition;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.Select;
import org.openqa.selenium.support.ui.WebDriverWait;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.web.servlet.context.ServletWebServerApplicationContext;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.Network;
import org.testcontainers.selenium.BrowserWebDriverContainer;

@SpringBootTest
(
    classes = AllTestConfig.class,
    webEnvironment = SpringBootTest.WebEnvironment.DEFINED_PORT
)
@ActiveProfiles(resolver = DevProfilesResolver.class)
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class GeneralSeleniumIT
{

    public static final int TIMEOUT_MILLIS = 15000;

    @Autowired
    private TestDbInitializer testDbInitializer;

    @Autowired
    private WebContextUtil webContextUtil;

    @Autowired
    private JdbcTemplate template;

    @Autowired
    private AccountDAO accountDAO;

    private static final String RECORD_JS_ERRORS_SCRIPT = """
        if(typeof Session !== "undefined" && !Session.seleniumErrors)
        {
            Session.seleniumErrors = [];
            const onError = Session.onError;
            Session.onError = function(error, ...rest)
            {
                Session.seleniumErrors.push
                (
                    error == null
                        ? String(error)
                        : error.stack || String(error)
                );
                return onError.call(this, error, ...rest);
            };
        }
        """;
    private static final String JS_ERROR_DETAILS_SCRIPT = """
        const dialog = document.getElementById("error-generation-text");
        return "recorded errors: "
            + JSON.stringify
            (
                typeof Session === "undefined"
                    ? null
                    : Session.seleniumErrors ?? null
            )
            + ", error dialog: " + JSON.stringify(dialog?.textContent ?? null)
            + ", url: " + location.href;
        """;

    // the moderators' count of the evidence they haven't voted on
    private static final String PERSONAL_TAB_ALERT = "#personal-tab .tab-alert";
    private static final String REPORT_FORM_EVIDENCE =
        "Reported through the report form of the character view.";

    // the server-rendered runtime config: the session's principal
    private static final String AUTHENTICATED_NAME_SCRIPT = """
        const config = document.getElementById("sc2pulse-config");
        return JSON.parse(config.textContent).authenticatedName;
        """;

    private static WebDriver driver;
    private static WebDriverWait wait;
    private static JavascriptExecutor js;

    private static String root;

    private static boolean dataReady = false;
    private static int port;

    private static BrowserWebDriverContainer BROWSER_CONTAINER;

    @BeforeAll
    public static void init
    (
        @Autowired AccountDAO accountDAO,
        @Autowired ServletWebServerApplicationContext webServerAppCtxt,
        @Value("${org.testcontainers.selenium.image.name}") String seleniumImageName,
        @Value("${org.testcontainers.selenium.headless:#{'true'}}") boolean headless,
        @Value("${org.testcontainers.host:'host.docker.internal'}") String testContainersHost,
        @Autowired Network network
    )
    throws Exception
    {
        port = webServerAppCtxt.getWebServer().getPort();
        root = "http://" + testContainersHost + ":" + port;
        BROWSER_CONTAINER
            = new BrowserWebDriverContainer(seleniumImageName).withNetwork(network);
        driver = initDriver(seleniumImageName, headless, testContainersHost, root);
        wait = new WebDriverWait(driver, Duration.ofMillis(TIMEOUT_MILLIS));
        js = (JavascriptExecutor) driver;
    }

    private static WebDriver initDriver
    (
        String seleniumImageName,
        boolean headless,
        String testContainersHost,
        String root
    )
    {
        BROWSER_CONTAINER.start();
        return new RemoteWebDriver
        (
            BROWSER_CONTAINER.getSeleniumAddress(),
            getCapabilities(seleniumImageName, headless, testContainersHost, root)
        );
    }

    public static Capabilities getCapabilities
    (
        String seleniumImageName,
        boolean headless,
        String testContainersHost,
        String root
    )
    {
        String seleniumImageNameLower = seleniumImageName.toLowerCase();
        if(seleniumImageNameLower.contains("firefox"))
            return getFirefoxCapabilities(headless, testContainersHost);
        if(seleniumImageNameLower.contains("chrome"))
            return getChromeCapabilities(headless, root);
        return new MutableCapabilities();
    }

    public static Capabilities getChromeCapabilities(boolean headless, String root)
    {
        ChromeOptions options = new ChromeOptions();
        options.addArguments("--unsafely-treat-insecure-origin-as-secure=" + root);
        if(headless)
        {
            options.addArguments("--headless=new");
            options.addArguments("--window-size=1920,1080");
        }
        return options;
    }

    public static Capabilities getFirefoxCapabilities(boolean headless, String testContainersHost)
    {
        FirefoxOptions options = new FirefoxOptions();
        options.addPreference("dom.securecontext.allowlist", testContainersHost)
            .addPreference("security.mixed_content.upgrade_display_content", false)
            //the allowlisted host is a secure context: POST forms (logout)
            //would ask before sending to http
            .addPreference("security.warn_submit_secure_to_insecure", false);
        if(headless)
        {
            options.addArguments("--headless");
            options.addArguments("--window-size=1920,1080");
        }
        return options;
    }

    //setup data in before each for easier auto wiring.
    @BeforeEach
    public void setupDataOnce()
    {
        if(dataReady) return;

        testDbInitializer.setupData();
        dataReady = true;
    }

    @AfterAll
    public static void afterAll()
    throws Exception
    {
        driver.close();
        BROWSER_CONTAINER.close();
    }

    @Test
    public void testAboutUI()
    {
        getAndWaitAndCheckJsErrors(driver, wait, root + "/about", "#about");
    }

    @Test
    public void testPrivacyUI()
    {
        getAndWaitAndCheckJsErrors(driver, wait, root + "/privacy-policy", "#privacy");
    }

    @Test
    @BlizzardTest
    public void testStatusUI()
    {
        getAndWaitAndCheckJsErrors(driver, wait, root + "/status", "#status");
    }

    @Test
    public void testContactsUI()
    {
        getAndWaitAndCheckJsErrors(driver, wait, root + "/contacts", "#contacts");
    }

    @Test
    @DiscordTest
    public void testDiscordBotUI()
    {
        getAndWaitAndCheckJsErrors(driver, wait, root + "/discord/bot", "#faq");
    }

    @Test
    public void testSitemap()
    {
        // canonical: all regions and leagues, the default sort left out
        String url = webContextUtil.getPublicUrl()
            + "ladder?season=" + SeasonGenerator.DEFAULT_SEASON_ID
            + "&queue=LOTV_1V1"
            + "&teamType=ARRANGED";
        url = url.replaceAll("&", "&amp;");
        driver.get(root + "/sitemap.xml");
        //xml document with XPath locator doesn't work, using text match instead
        assertTrue(driver.getPageSource().contains("<loc>" + url + "</loc>"));
    }

    /*
        Legacy URLs against the real server and app: the app shows the
        server's redirect target unchanged and the shell's canonical tag names
        it, so the server's Java rules and the app's agree (it replaces
        non-canonical URLs). Every route's rules are tested by the shared
        cases, MockMvc and router tests; this tests the wiring: the filter,
        the fragment kept across the redirect, encoding, the app's
        replacement, the canonical tag.
     */
    @Test
    public void testLegacyUrls()
    throws Exception
    {
        verifyLegacyUrl
        (
            "/?type=ladder&teamType=arranged&queue=lotv_1v1&season="
                + SeasonGenerator.DEFAULT_SEASON_ID
                + "&region=EU&region=US&m=1",
            "#stats-race",
            "/ladder?season=" + SeasonGenerator.DEFAULT_SEASON_ID
                + "&queue=LOTV_1V1&teamType=ARRANGED&region=US&region=EU",
            // the legacy tab's route
            "/ladder/race",
            "#stats-race.show.active"
        );
        verifyLegacyUrl
        (
            "/?type=search&name=%C2%A0S%C3%A9rral%231234+",
            "",
            "/search/players?name=S%C3%A9rral%231234",
            "/search/players",
            "#search.show.active"
        );
        checkJsErrors();
    }

    private void verifyLegacyUrl
    (
        String legacyUrl,
        String fragment,
        String location,
        String shownPath,
        String paneSelector
    )
    throws IOException, InterruptedException
    {
        HttpResponse<Void> response = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.NEVER)
            .build()
            .send
            (
                HttpRequest.newBuilder
                (
                    URI.create("http://localhost:" + port + legacyUrl)
                ).build(),
                HttpResponse.BodyHandlers.discarding()
            );
        assertEquals(301, response.statusCode());
        assertEquals
        (
            location,
            response.headers().firstValue("Location").orElseThrow()
        );

        // the route is shown after the app's replacement, which comes first
        getAndWait(driver, wait, root + legacyUrl + fragment, paneSelector);
        assertEquals
        (
            root + shownPath + location.substring(location.indexOf('?')),
            driver.getCurrentUrl()
        );
        // the server's canonical tag of the redirect target (step 3)
        assertEquals
        (
            webContextUtil.getPublicUrl() + location.substring(1),
            driver.findElement(By.cssSelector("link[rel=\"canonical\"]"))
                .getDomAttribute("href")
        );
    }

    @Test
    public void testLadderUI()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#stats-tab", "#stats.show.active");
        clickAndWait(driver, wait, "#form-ladder button[type=\"submit\"]", "tr[data-team-id]");

        //popovers
        togglePopovers(driver, wait, driver.findElement(By.cssSelector("#ladder-top-tab")), "#ladder tbody tr:nth-child(10n)");

        //pagination, the lowest US diamond team is on the second page
        clickAndWait(driver, wait,
            "#ladder-top li.page-item:not(.disabled) a[data-page-count=\"1\"]",
            "tr[data-team-id='161']");
        //back
        clickAndWait(driver, wait,
            "#ladder-top li.page-item:not(.disabled) a[data-page-count=\"-1\"]",
            "tr[data-team-id='280']");

        //character
        clickAndWait(driver, wait, "#ladder a.player-link", "#player-info.modal.show");
        switchTabsAndToggleInputs(driver, wait, "#player-stats-tabs");
        clickAndWait(driver, wait, "#player-info button.close:not(.close-left)", ".no-popup-hide:not(.d-none)");

        //population
        switchTabsAndToggleInputs(driver, wait, "#stats-tabs");

        checkJsErrors();
    }

    @Test
    public void testOnline()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#online-tab", "#online.show.active");
        js.executeScript
        (
            "document.querySelector('#online-to').value="
                + "'"
                + SeasonGenerator.DEFAULT_SEASON_START
                    .toLocalDate()
                    .plusDays(1)
                + "'"
        );
        clickAndWait(driver, wait, "#form-online button[type=\"submit\"]", "#online-data:not(.d-none)");
        clickCanvases(driver, wait, "#online-data");
        checkJsErrors();
    }


    @Test
    public void testSearch()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#search-all-tab", "#search-all.show.active");

        WebElement searchInput = driver.findElement(By.cssSelector("#search-player-name"));
        //player
        clickAndWait(driver, wait, "#search-tab", "#search.show.active");
        searchInput.sendKeys("character");
        clickAndWait(driver, wait, "#form-search button[type=\"submit\"]", "#search .loading-complete #search-result-all:not(.d-none)");

        searchInput.sendKeys(Keys.HOME, Keys.chord(Keys.SHIFT, Keys.END), Keys.BACK_SPACE);
        //find by bnet profile link
        searchInput.sendKeys("https://starcraft2.blizzard.com/en-us/profile/1/1/10");
        clickAndWait(driver, wait, "#form-search button[type=\"submit\"]", "#search .loading-complete #search-result-all:not(.d-none) tbody tr");

        //clan
        testClanCursorSearch(driver, wait);

        checkJsErrors();
    }

    // the clan search has its own loading indicator, not the loading screen
    private static void searchClans(WebDriver driver, WebDriverWait wait)
    {
        clickAndWait
        (
            driver, wait,
            "#form-search-clan button[type=\"submit\"]",
            "#search-clan .loading-complete #search-result-clan-all:not(.d-none)"
        );
    }

    private static void testClanCursorSearch(WebDriver driver, WebDriverWait wait)
    {
        clickAndWait(driver, wait, "#search-clan-tab", "#search-clan.show.active");
        Select cursor = new Select(driver.findElement(By.cssSelector("#clan-search-sort-by")));
        WebElement tagOrNameInput = driver.findElement(By.cssSelector("#clan-search-tag-name"));
        for(int i = 0; i < cursor.getOptions().size(); i++)
        {
            cursor.selectByIndex(i);
            searchClans(driver, wait);
            tagOrNameInput.sendKeys("AURA");
            searchClans(driver, wait);
            tagOrNameInput.sendKeys(Keys.HOME, Keys.chord(Keys.SHIFT, Keys.END), Keys.BACK_SPACE);
        }
        clickAndWait(driver, wait, "#search-result-clan .clan-auto-search", "#search-result-all:not(.d-none)");
    }

    @Test
    public void testSettings()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#personal-tab", "#personal.show.active");
        clickAndWait
        (
            driver,
            wait,
            "#personal-settings-tab",
            "#personal-settings.show.active"
        );
        toggleInputs(driver, "#personal-settings");
        //the settings tab writes, the app applies the theme
        clickAndWait(driver, wait, "#theme-dark", "body.theme-dark");
        clickAndWait(driver, wait, "#theme-light", "body.theme-light");
        checkJsErrors();
    }

    @Test
    public void testMmrHistory()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#stats-tab", "#stats.show.active");
        clickAndWait(driver, wait, "#form-ladder button[type=\"submit\"]", "tr[data-team-id]");
        driver.findElements(By.cssSelector("#ladder .team-buffer-toggle")).stream()
            .limit(3)
            .forEach(e->waitToBeClickableAndClick(wait, e));
        clickDropdown(driver, wait, driver.findElement(By.cssSelector("#team-buffer-copy")));
        WebElement teamBufferCollapse = driver.findElement(By.cssSelector("#team-buffer-collapse"));
        teamBufferCollapse.click();
        teamBufferCollapse.click();
        String mmrHistoryUrl = driver.findElement(By.cssSelector("#team-buffer-mmr")).getAttribute("href");
        driver.findElement(By.cssSelector("#team-buffer-clear")).click();
        driver.get(mmrHistoryUrl);
        //the History tab, the Teams tab renders when it's shown
        wait.until(presenceOfElementLocated(By.cssSelector(
            "#team-mmr-history-loading.loading-complete")));
        recordJsErrors(driver);
        switchTabsAndToggleInputs(driver, wait, "#team-mmr-tabs");
        checkJsErrors();
    }

    @Test
    public void testVersus()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#search-all-tab", "#search-all.show.active");

        clickAndWait(driver, wait, "#search-clan-tab", "#search-clan.show.active");
        //both clans
        searchClans(driver, wait);
        driver.findElements(By.cssSelector("#search-result-clan .team-buffer-toggle")).stream()
            .limit(2)
            .forEach(WebElement::click);
        driver.findElement(By.cssSelector("#team-buffer-collapse")).click();
        Select groupSelect = new Select(driver.findElement(By.cssSelector(".buffer-group")));
        groupSelect.selectByIndex(1);
        clickAndWait(driver, wait, "#team-buffer-versus", "#versus-modal:not(.d-none)");
        driver.findElement(By.cssSelector("#team-buffer-collapse")).click();
        driver.findElement(By.cssSelector("#team-buffer-clear")).click();
        clickAndWait(driver, wait, "#load-more-matches-versus", "#matches-versus tbody tr:nth-child(20)");
        clickAndWait(driver, wait, "#load-more-matches-versus", "#matches-versus tbody tr:nth-child(25)");
        toggleInputs(driver, "[data-view-name=\"versus\"]");
        clickAndWait(driver, wait, "#versus-modal .close:not(.close-left)", ".tab-content-main:not(.d-none)");
        checkJsErrors();
    }

    @Test
    public void testClanGroup()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#search-all-tab", "#search.show.active");
        clickAndWait(driver, wait, "#search-clan-tab", "#search-clan.show.active");
        searchClans(driver, wait);
        clickAndWait(driver, wait, "#search-result-clan .clan-auto-search", "#group:not(.d-none)");
        switchTabsAndToggleInputs(driver, wait, "#group-tabs");
        checkJsErrors();
    }

    @Test
    public void testAccountGroup()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#stats-tab", "#stats.show.active");
        clickAndWait(driver, wait, "#form-ladder button[type=\"submit\"]", "tr[data-team-id]");
        clickAndWait(driver, wait, "#ladder a.player-link", "#player-info.modal.show");
        clickAndWait(driver, wait, "#player-info .group-link", "#group:not(.d-none)");
        switchTabsAndToggleInputs(driver, wait, "#group-tabs");
        checkJsErrors();
    }

    @Test
    public void testPersonal()
    {
        String battleTag = accountDAO
            .findByIds(Set.of(TestDbInitializer.SIGNED_IN_ACCOUNT_ID))
            .get(0)
            .getFakeOrRealBattleTag();
        signIn(TestDbInitializer.SIGNED_IN_ACCOUNT_ID);
        try
        {
            loadMainPage(driver, wait);
            wait.until(textToBe(
                By.cssSelector("#personal-tab .tab-name"), battleTag));
            clickAndWait
            (
                driver,
                wait,
                "#personal-tab",
                "#personal.show.active"
            );
            switchTabsAndToggleInputs(driver, wait, "#personal-tabs");
            clickAndWait
            (
                driver,
                wait,
                "#personal-characters-tab",
                "#personal-characters-table tbody tr"
            );
            clickAndWait
            (
                driver,
                wait,
                "#personal-following-characters-tab",
                "#following-characters-table tbody tr"
            );
            clickAndWait
            (
                driver,
                wait,
                "#personal-following-tab",
                "#personal-following.show.active"
            );
            clickAndWait
            (
                driver,
                wait,
                "#form-following-ladder button[type=\"submit\"]",
                "#following-ladder tr[data-team-id]"
            );
            checkJsErrors();

            testFollow();
            clickAndWait
            (
                driver,
                wait,
                "#personal-tab",
                "#personal.show.active"
            );

            clickAndWait
            (
                driver,
                wait,
                "#personal-account-tab",
                "#personal-account.show.active"
            );
            assertEquals
            (
                battleTag,
                driver.findElement(By.cssSelector("#login-battletag")).getText()
            );
            assertEquals
            (
                "user",
                driver.findElement(By.cssSelector("#login-roles")).getText()
            );
            WebElement logout = driver.findElement(By.cssSelector
            (
                "#personal-account form button[type=\"submit\"]"
            ));
            waitToBeClickableAndClick(wait, logout);
            wait.until(stalenessOf(logout));
            loadMainPage(driver, wait);
            Object authenticatedName =
                js.executeScript(AUTHENTICATED_NAME_SCRIPT);
            assertTrue
            (
                authenticatedName == null
                    || "anonymousUser".equals(authenticatedName),
                "signed in after logout: " + authenticatedName
            );
            checkJsErrors();
        }
        finally
        {
            signOut();
        }
    }

    /*
        Follows a character in the character view, the personal following
        table shows it; unfollows it from there, the table drops it.
     */
    private void testFollow()
    {
        // the staff user's character isn't followed (TestDbInitializer)
        long characterId = TestDbInitializer.STAFF_ACCOUNT_ID;
        String followingRow = "#following-characters-table"
            + " a[data-character-id=\"" + characterId + "\"]";
        getAndWait
        (
            driver,
            wait,
            root + "/character/" + characterId,
            "#player-info.modal.show #follow-button:not(.d-none)"
        );
        clickAndWait
        (
            driver,
            wait,
            "#follow-button",
            "#unfollow-button:not(.d-none)"
        );
        closeCharacter();
        clickAndWait(driver, wait, "#personal-tab", "#personal.show.active");
        clickAndWait
        (
            driver,
            wait,
            "#personal-following-characters-tab",
            followingRow
        );
        clickAndWait
        (
            driver,
            wait,
            followingRow,
            "#player-info.modal.show #unfollow-button:not(.d-none)"
        );
        clickAndWait
        (
            driver,
            wait,
            "#unfollow-button",
            "#follow-button:not(.d-none)"
        );
        closeCharacter();
        wait.until(presenceOfElementLocated(By.cssSelector
        (
            "#personal-following-characters.show.active"
        )));
        wait.until(numberOfElementsToBe(By.cssSelector(followingRow), 0));
        checkJsErrors();
    }

    // The character view's header close: back to the section under it.
    private void closeCharacter()
    {
        clickAndWait
        (
            driver,
            wait,
            "#player-info button.close:not(.close-left)",
            ".tab-content-main:not(.d-none)"
        );
        wait.until(numberOfElementsToBe(By.id("player-info"), 0));
    }

    /*
        A moderator's reports tab: the unreviewed evidence in the tab alerts,
        a vote there, a vote in the character view that the tab follows, and
        the report form.
     */
    @Test
    public void testReports()
    {
        signIn(TestDbInitializer.STAFF_ACCOUNT_ID);
        try
        {
            loadMainPage(driver, wait);
            showAllReports();
            // TestDbInitializer: the staff user hasn't voted on it
            wait.until(textToBe(By.cssSelector(PERSONAL_TAB_ALERT), "1"));
            toggleInputs(driver, "#all-character-reports");

            String unreviewed = evidenceSelector("Sniped my stream");
            clickAndWait
            (
                driver,
                wait,
                unreviewed + " [data-vote=\"true\"]",
                unreviewed + " [data-vote=\"true\"].bg-success"
            );
            wait.until(presenceOfElementLocated
            (
                By.cssSelector(PERSONAL_TAB_ALERT + ".d-none")
            ));

            // the staff user voted for it, the character view changes it
            String voted = evidenceSelector("Suspiciously perfect macro");
            String characterVoted = voted.replace
            (
                "#all-character-reports",
                "#character-reports"
            );
            clickAndWait
            (
                driver,
                wait,
                "#all-character-reports a.player-link[data-character-id=\""
                    + TestDbInitializer.FIRST_TEAM_ID + "\"]",
                "#player-info.modal.show"
            );
            // the flag follows the reports, they load after the modal shows
            String reportFlag = "#player-info-title .player-flag-class-cheater";
            wait.until(presenceOfElementLocated(By.cssSelector(reportFlag)));
            clickAndWait(driver, wait, reportFlag, "#character-reports.show");
            clickAndWait
            (
                driver,
                wait,
                characterVoted + " [data-vote=\"false\"]",
                characterVoted + " [data-vote=\"false\"].bg-danger"
            );
            testReportForm();
            closeCharacter();
            wait.until(presenceOfElementLocated
            (
                By.cssSelector(voted + " [data-vote=\"false\"].bg-danger")
            ));
            assertEquals
            (
                0,
                driver.findElements(By.cssSelector
                (
                    voted + " [data-vote=\"true\"].bg-success"
                )).size()
            );
            checkJsErrors();

            // the reported evidence is new and unreviewed
            loadMainPage(driver, wait);
            showAllReports();
            wait.until(textToBe(By.cssSelector(PERSONAL_TAB_ALERT), "1"));
            driver.findElement(By.cssSelector
            (
                evidenceSelector(REPORT_FORM_EVIDENCE)
            ));
            checkJsErrors();
        }
        finally
        {
            signOut();
        }
    }

    /*
        The staff user reveals the account of a character as the pro player
        it created (TestDbInitializer#createRevealLog), unlinks it again and
        edits the player.
     */
    @Test
    public void testReveal()
    {
        signIn(TestDbInitializer.STAFF_ACCOUNT_ID);
        try
        {
            getAndWait
            (
                driver,
                wait,
                root + "/character/"
                    + TestDbInitializer.REVEAL_LOG_ACCOUNT_ID,
                "#player-info.modal.show"
            );
            showReveal();
            assertEquals("Reveal", revealSubmitButton().getText());
            toggleInputs(driver, "#form-reveal-log");
            driver.findElement(By.id("modal-reveal-player-input"))
                .sendKeys("quill");
            wait.until(presenceOfElementLocated(By.cssSelector
            (
                "#modal-reveal-player-players input[type=\"radio\"]:checked"
            )));
            submitReveal();

            // the character view shows the revealed account: unlink it
            showReveal();
            WebElement unlink = revealSubmitButton();
            assertEquals("Unlink", unlink.getText());
            assertTrue
            (
                driver.findElement(By.id("modal-reveal-player-input"))
                    .getDomProperty("value")
                    .startsWith("Quill")
            );
            wait.until(presenceOfElementLocated(By.cssSelector
            (
                "#modal-reveal-player .blame .c-divider-hr"
            )));
            submitReveal();

            showReveal();
            assertEquals("Reveal", revealSubmitButton().getText());
            driver.findElement(By.id("modal-reveal-player-input"))
                .sendKeys("quill");
            clickAndWait
            (
                driver,
                wait,
                "#pro-player-edit",
                "#reveal-player-edit.show"
            );
            assertEquals
            (
                "Quill",
                driver.findElement(By.id("pro-player-edit-nickname"))
                    .getDomProperty("value")
            );
            WebElement version =
                driver.findElement(By.name("pro-player-version"));
            String loadedVersion = version.getDomProperty("value");
            WebElement earnings =
                driver.findElement(By.id("pro-player-edit-earnings"));
            earnings.clear();
            earnings.sendKeys("7000");
            driver.findElement(By.cssSelector
            (
                "#reveal-player-edit-form button[type=\"submit\"]"
            )).click();
            // the form shows the saved player, a new version
            wait.until(d->!loadedVersion.equals(version.getDomProperty("value")));
            assertEquals("7000", earnings.getDomProperty("value"));
            checkJsErrors();
        }
        finally
        {
            signOut();
        }
    }

    private void showReveal()
    {
        clickAndWait
        (
            driver,
            wait,
            "#player-info .modal-footer button.btn-info",
            "#modal-reveal-player.show #reveal-log-entries .entry"
        );
    }

    private WebElement revealSubmitButton()
    {
        return driver.findElement(By.cssSelector
        (
            "#modal-reveal-player-form button[type=\"submit\"]"
        ));
    }

    // Reveals or unlinks: the character view opens again with its Links tab.
    private void submitReveal()
    {
        clickAndWait
        (
            driver,
            wait,
            "#modal-reveal-player-form"
                + " button[type=\"submit\"]:not([disabled])",
            "#player-stats-player.active.show"
        );
        wait.until(numberOfElementsToBe(By.id("modal-reveal-player"), 0));
        wait.until(numberOfElementsToBe(By.cssSelector(".modal-backdrop"), 0));
    }

    // The report form of the shown character.
    private void testReportForm()
    {
        clickAndWait
        (
            driver,
            wait,
            "#report-character-toggle",
            "#report-character-modal.show"
        );
        new Select(driver.findElement(By.id("report-character-type")))
            .selectByValue("GRIEFER");
        driver.findElement(By.id("report-character-evidence"))
            .sendKeys(REPORT_FORM_EVIDENCE);
        clickAndWait
        (
            driver,
            wait,
            "#report-character-form button[type=\"submit\"]",
            "#modal-generic.show"
        );
        assertEquals
        (
            "Report submitted",
            driver.findElement(By.cssSelector("#modal-generic .title-text"))
                .getText()
        );
        waitToBeClickableAndClick
        (
            wait,
            driver.findElement(By.cssSelector("#modal-generic button.close"))
        );
        wait.until(numberOfElementsToBe(By.id("modal-generic"), 0));
        /*
            Its backdrop fades out with it. None is left: the embedded
            character view has none, the report dialog closed before this
            one was shown.
         */
        wait.until(numberOfElementsToBe(By.cssSelector(".modal-backdrop"), 0));
    }

    private void showAllReports()
    {
        clickAndWait(driver, wait, "#personal-tab", "#personal.show.active");
        clickAndWait
        (
            driver,
            wait,
            "#all-character-reports-tab",
            "#all-character-reports.show.active .evidence"
        );
    }

    // The evidence of the reports tab whose text starts with the prefix.
    private String evidenceSelector(String descriptionPrefix)
    {
        WebElement evidence = driver.findElement(By.xpath
        (
            "//*[@id='all-character-reports']//article[@data-evidence-id]"
                + "[p[starts-with(normalize-space(), '"
                + descriptionPrefix + "')]]"
        ));
        return "#all-character-reports [data-evidence-id=\""
            + evidence.getAttribute("data-evidence-id") + "\"]";
    }

    @Test
    public void testStreamUI()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#search-all-tab", "#search.show.active");
        clickAndWait
        (
            driver,
            wait,
            "#search-stream-tab",
            "#search-stream.show.active"
                + " #search-stream-container.loading-complete"
        );
        toggleInputs(driver, "#search-stream");
        checkJsErrors();
    }

    @Test
    public void testTeamSearchUI()
    {
        loadMainPage(driver, wait);
        clickAndWait(driver, wait, "#search-all-tab", "#search.show.active");
        clickAndWait(driver, wait, "#search-team-tab", "#search-team.show.active");

        testTeamSearchSelects();
        testTeamSearchRating();
        testTeamSearchWins();
    }

    private void testTeamSearchSelects()
    {
        Select queue = new Select(driver.findElement(By.cssSelector("#search-team-queue")));
        Select league = new Select(driver.findElement(By.cssSelector("#search-team-league")));
        Select region = new Select(driver.findElement(By.cssSelector("#search-team-region")));
        for(int qi = 0; qi < queue.getOptions().size(); qi++)
        {
            queue.selectByIndex(qi);
            for(int li = 0; li < league.getOptions().size(); li++)
            {
                league.selectByIndex(li);
                for(int ri = 0; ri < region.getOptions().size(); ri++)
                {
                    region.selectByIndex(ri);
                    clickAndWait
                    (
                        driver,
                        wait,
                        "#search-team button[type=\"submit\"]",
                        "#search-team .loading-complete *[data-team-id]"
                    );
                    toggleSelects(driver.findElements(By.cssSelector("#search-team-sort")));
                }
            }
        }
        queue.selectByIndex(0);
        league.selectByIndex(0);
        region.selectByIndex(0);
        checkJsErrors();
    }

    private void testTeamSearchRating()
    {
        WebElement mmrInput = driver.findElement(By.cssSelector("#search-team-rating"));
        //bronze, includes a team that the wins search below finds
        mmrInput.sendKeys("1250");
        clickAndWait
        (
            driver,
            wait,
            "#search-team button[type=\"submit\"]",
            "#search-team .loading-complete *[data-team-id]"
        );
        toggleSelects(driver.findElements(By.cssSelector("#search-team-sort")));
        checkJsErrors();
    }

    private void testTeamSearchWins()
    {
        WebElement winsInput = driver.findElement(By.cssSelector("#search-team-wins"));
        winsInput.sendKeys("30");
        clickAndWait
        (
            driver,
            wait,
            "#search-team button[type=\"submit\"]",
            "#search-team .loading-complete *[data-team-id]"
        );
        toggleSelects(driver.findElements(By.cssSelector("#search-team-sort")));
        checkJsErrors();
    }

    public static void switchTabsAndToggleInputs(WebDriver driver, WebDriverWait wait, String tabContainerSelector)
    {
        driver.findElement(By.cssSelector(tabContainerSelector))
            .findElements(By.cssSelector(".nav-link"))
            .forEach(l->{
                String contentId = "#" + l.getAttribute("aria-controls");
                clickAndWait(driver, wait, "#" + l.getAttribute("id") , contentId +  ".show.active");
                waitForDynamicContent(driver, wait, contentId);
                toggleInputs(driver, contentId);
                clickCanvases(driver, wait, contentId);
            });
    }

    /*
        Signs the browser in as the account (test-only TestLoginController,
        no OAuth2 flow). The driver is shared: pair it with signOut.
     */
    private static void signIn(long accountId)
    {
        driver.get(root + "/test/login?accountId=" + accountId);
    }

    private static void signOut()
    {
        driver.manage().deleteAllCookies();
    }

    public static void loadMainPage(WebDriver driver, WebDriverWait wait)
    {
        getAndWait(driver, wait, root + "/", "#form-ladder-season-picker option");
    }

    public static void waitForInvisibilityOfLoadingScreen(WebDriverWait wait)
    {
        wait.until(invisibilityOfElementLocated(By.id("status-generating-fullscreen")));
    }

    public static void clickAndWait(WebDriver driver, WebDriverWait wait, String clickSelector, String waitSelector)
    {
        waitForInvisibilityOfLoadingScreen(wait);
        WebElement e = driver.findElement(By.cssSelector(clickSelector));
        waitToBeClickableAndClick(wait, e);
        wait.until(presenceOfElementLocated(By.cssSelector(waitSelector)));
        waitForInvisibilityOfLoadingScreen(wait);
        recordJsErrors(driver);
    }

    public static void waitToBeClickableAndClick(WebDriverWait wait, WebElement element)
    {
        wait.until(elementToBeClickable(element));
        element.click();
    }

    public static void getAndWait(WebDriver driver, WebDriverWait wait, String url, String waitSelector)
    {
        driver.get(url);
        wait.until(presenceOfElementLocated(By.cssSelector(waitSelector)));
        recordJsErrors(driver);
    }

    /*
        Records the errors the app flags with js-error-detected for the failure
        message of checkJsErrors. Installed once per page, after it has loaded:
        errors of an earlier moment only have the error dialog's text.
     */
    private static void recordJsErrors(WebDriver driver)
    {
        ((JavascriptExecutor) driver).executeScript(RECORD_JS_ERRORS_SCRIPT);
    }

    private static void checkJsErrors()
    {
        if(driver.findElement(By.cssSelector("body")).getAttribute("class").contains("js-error-detected"))
        {
            fail("JavaScript errors detected: " + ((JavascriptExecutor) driver)
                .executeScript(JS_ERROR_DETAILS_SCRIPT));
        }
    }

    public static void getAndWaitAndCheckJsErrors
    (
        WebDriver driver,
        WebDriverWait wait,
        String url,
        String waitSelector
    )
    {
        getAndWait(driver, wait, url, waitSelector);
        checkJsErrors();
    }

    public static void toggleInput(WebDriver driver, String selector, String value)
    {
        WebElement element = driver.findElement(By.cssSelector(selector));
        element.sendKeys(value);
        element.sendKeys("");
    }

    public static void makeEnhancedInputsVisible(WebDriver driver, String containerSelector)
    {
        driver.findElements(By.cssSelector(containerSelector + " .enhanced"))
            .forEach(e->js.executeScript("arguments[0].classList.add('enhanced-ctl-visible')", e));
    }

    public static void toggleInputs(WebDriver driver, String containerSelector)
    {
        makeEnhancedInputsVisible(driver, containerSelector);
        toggleCheckboxes(driver, containerSelector);
        toggleSelects(driver, containerSelector);
        toggleRadios(driver, containerSelector);
    }

    public static void toggleCheckboxes(Collection<? extends WebElement> checkboxes)
    {
        for(WebElement checkbox : checkboxes)
        {
            checkbox.click();
            checkbox.click();
        }
    }

    public static void toggleCheckboxes(WebDriver driver, String containerSelector)
    {
        toggleCheckboxes(driver.findElements(By.cssSelector(
            containerSelector + " input[type=\"checkbox\"]")));
    }

    public static void toggleSelects(Collection<? extends WebElement> selects)
    {
        selects.stream()
            .map(Select::new)
            .forEach(s->{
                if(s.isMultiple())
                {
                    for(int i = 0; i < 2; i++)
                        s.getOptions().forEach(option->
                        {
                            scrollTo(driver, option);
                            boolean wasSelected = option.isSelected();
                            new Actions(driver)
                                .keyDown(Keys.CONTROL)
                                .click(option)
                                .keyUp(Keys.CONTROL)
                                .build()
                                .perform();
                            wait.until(d->option.isSelected() != wasSelected);
                        });
                }
                else
                {
                    //disabled options can't be selected, e.g. the random team
                    //type of 1v1
                    List<Integer> enabled = new ArrayList<>();
                    for(int i = 0; i < s.getOptions().size(); i++)
                        if(s.getOptions().get(i).isEnabled()) enabled.add(i);
                    enabled.forEach(s::selectByIndex);
                    for(int i = enabled.size() - 1; i >= 0; i--)
                        s.selectByIndex(enabled.get(i));
                }
            });
    }

    public static void toggleSelects(WebDriver driver, String containerSelector)
    {
        toggleSelects(driver.findElements(By.cssSelector(containerSelector + " select")));
    }

    public static void toggleRadios(List<? extends WebElement> radios)
    {
        radios.forEach(WebElement::click);
        for(int i = radios.size() - 1; i >= 0; i--) radios.get(i).click();
    }

    public static void toggleRadios(WebDriver driver, String containerSelector)
    {
        toggleRadios(driver.findElements(By.cssSelector(containerSelector + " input[type=\"radio\"]")));
    }

    public static void clickCanvases(WebDriver driver, WebDriverWait wait, String containerSelector)
    {
        driver.findElements(By.cssSelector(containerSelector + " section:not(.d-none) canvas"))
            .forEach(webElement->waitToBeClickableAndClick(wait, webElement));
    }

    public static void togglePopovers
    (WebDriver driver, WebDriverWait wait, WebElement nonPopoverElement, String containerSelector)
    {
        for(WebElement elem : driver.findElements(By.cssSelector(containerSelector + " [data-toggle=\"popover\"]")))
        {
            elem.click();
            wait.until(presenceOfElementLocated(By.cssSelector(".popover.show")));
            nonPopoverElement.click();
            wait.until(invisibilityOfElementLocated(By.cssSelector(".popover.show")));
        }
    }

    public static void clickDropdown(WebDriver driver, WebDriverWait wait, WebElement dropdown)
    {
        String id = dropdown.getAttribute("id");
        WebElement menu = driver.findElement(
            By.cssSelector(".dropdown-menu[aria" + "-labelledby=\"" + id + "\"]"));
        for (WebElement menuItem : menu.findElements(By.cssSelector(".dropdown-item")))
        {
            dropdown.click();
            wait.until(visibilityOf(menu));
            menuItem.click();
            wait.until(invisibilityOf(menu));
        }
    }

    public static void scrollToTop()
    {
        js.executeScript("window.scrollTo(0, 0);");
    }

    public static void scrollTo(WebDriver driver, WebElement element)
    {
        ((JavascriptExecutor) driver).executeScript("arguments[0].scrollIntoView(true);", element);
    }

    public static void waitForDynamicContent(WebDriver driver, WebDriverWait wait, String selector)
    {
        WebElement container = driver.findElement(By.cssSelector(selector));
        if(!container.getAttribute("class").contains("container-loading")) return;

        WebElement loadingIndicators = container
            .findElement(By.cssSelector(".container-indicator-loading-default"));
        while
        (
            !container.getAttribute("class").contains("loading-complete")
            && !container.getAttribute("class").contains("loading-error")
        )
        {
            scrollToTop();
            scrollTo(driver, loadingIndicators);
            ExpectedCondition<Boolean> contentLoaded = ExpectedConditions.or
            (
                ExpectedConditions.attributeContains(container, "class", "loading-complete"),
                ExpectedConditions.attributeContains(container, "class", "loading-error"),
                ExpectedConditions.attributeContains(container, "class", "loading-none")
            );
            wait.until(contentLoaded);
        }
    }

}
