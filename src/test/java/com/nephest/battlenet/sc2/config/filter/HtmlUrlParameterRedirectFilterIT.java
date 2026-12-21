// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.filter;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderSearchDAO;
import com.nephest.battlenet.sc2.model.navigation.NavigationDirection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.convert.ConversionService;
import org.springframework.data.domain.KeysetScrollPosition;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class HtmlUrlParameterRedirectFilterIT
{

    private static final String LADDER =
        "season=1&queue=LOTV_1V1&teamType=ARRANGED";

    @Autowired
    private MockMvc mvc;

    @Autowired @Qualifier("mvcConversionService")
    private ConversionService mvcConversionService;

    @BeforeAll
    public static void beforeAll
    (
        @Autowired SeasonGenerator seasonGenerator
    )
    throws Exception
    {
        seasonGenerator.generateDefaultSeason(1);
    }

    private void verifyRedirect(String url, String location)
    throws Exception
    {
        // URI: no template encoding, the query as browsers send it
        mvc.perform(get(URI.create(url)).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isMovedPermanently())
            .andExpect(header().string(HttpHeaders.LOCATION, location));
    }

    private String cursor(Map<String, Object> position, int direction)
    {
        KeysetScrollPosition cursor = ScrollPosition.of
        (
            position,
            direction > 0
                ? ScrollPosition.Direction.FORWARD
                : ScrollPosition.Direction.BACKWARD
        );
        return (direction > 0
            ? NavigationDirection.FORWARD
            : NavigationDirection.BACKWARD).getRelativePosition()
            + "="
            + URLEncoder.encode
            (
                mvcConversionService.convert(cursor, String.class),
                StandardCharsets.UTF_8
            );
    }

    @CsvSource
    ({
        // the route's parameters normalized, the others kept, type and m gone
        "'/?type=ladder&teamType=arranged&queue=lotv_1v1&season=01&m=1"
            + "&sort=-rating&foo=%25&empty=',"
            + "'/ladder?" + LADDER + "&foo=%25&empty='",
        "'/?type=following-ladder&league=GOLD&" + LADDER + "',"
            + "'/personal/ladder?" + LADDER + "&league=GOLD'",
        "'/?type=search&name=%20Serral%20', '/search/players?name=Serral'",
        "'/?type=clan-search&region=&tagOrName=AURA&sort=-activeMembers',"
            + "'/search/clans?tagOrName=AURA'",
        "'/?type=team-search&league=GOLD&queue=LOTV_1V1&recent=true',"
            + "'/search/teams?queue=LOTV_1V1&league=GOLD&recent=true'",
        "'/?type=vod-search&mapId=07&race=', '/search/vods?mapId=7'",
        "'/?type=online&period=WEEK&to=1', '/stats/online?to=1&period=WEEK'",
        "'/?type=versus&clan2=2&clan1=1', '/versus?clan1=1&clan2=2'",
        "'/?type=group&clanId=1&m=1', '/group?clanId=1'",
        "'/team/history?type=team-mmr&teamLegacyUid=201-0-2-1.1.1',"
            + "'/team/history?teamLegacyUid=201-0-2-1.1.1'",
        "'/?type=team-mmr&teamLegacyUid=201-0-2-1.1.1',"
            + "'/team/history?teamLegacyUid=201-0-2-1.1.1'",
        "'/?type=character&id=01&m=1&foo=bar', '/character/1?foo=bar'",
        "'/?type=modal&id=x', '/'",
        // invalid values pass through: the route shows the error
        "'/?type=ladder&season=x&queue=lotv_1v1&teamType=ARRANGED',"
            + "'/ladder?season=x&queue=lotv_1v1&teamType=ARRANGED'",
        "'/?type=ladder', '/ladder'",
        "'/?type=versus&clan1=1', '/versus?clan1=1'"
    })
    @ParameterizedTest
    public void whenLegacyUrl_thenRedirectToRoute(String url, String location)
    throws Exception
    {
        verifyRedirect(url, location);
    }

    @Test
    public void whenContextPath_thenRedirectInContext()
    throws Exception
    {
        mvc.perform
        (
            get("/sc2/?type=search&name=a")
                .contextPath("/sc2")
                .contentType(MediaType.TEXT_HTML)
        )
            .andExpect(status().isMovedPermanently())
            .andExpect(header().string
            (
                HttpHeaders.LOCATION,
                "/sc2/search/players?name=a"
            ));
    }

    @ValueSource(strings = {
        "/?type=unknown",
        "/?type=",
        "/?type=character&id=x",
        "/?type=character",
        "/?type=character&id=1&id=2",
        "/team/history?type=unknown",
        // team history links only ever had their own type
        "/team/history?type=search&name=a"
    })
    @ParameterizedTest
    public void whenNoRoute_thenNotFound(String url)
    throws Exception
    {
        mvc.perform(get(URI.create(url)).contentType(MediaType.TEXT_HTML))
            .andExpect(status().isNotFound());
    }

    @Test
    public void whenNoType_thenApp()
    throws Exception
    {
        mvc.perform(get("/?m=1").contentType(MediaType.TEXT_HTML))
            .andExpect(status().isOk());
    }

    @ValueSource(strings = {"ladder", "following-ladder"})
    @ParameterizedTest
    public void testOldLadderParameters(String type)
    throws Exception
    {
        verifyRedirect
        (
            "/?type=" + type + "&" + LADDER.replace("teamType", "team-type")
                + "&us=true&eu=true&kr=false&cn=true"
                + "&bro=true&sil=true&gol=true&pla=true&dia=true&mas=true"
                + "&gra=true&otherParam=otherVal",
            (type.equals("ladder") ? "/ladder" : "/personal/ladder") + "?"
                + LADDER + "&region=US&region=EU&region=CN&otherParam=otherVal"
        );
    }

    @CsvSource
    ({
        "1, ''",
        "-1, '&sort=rating'"
    })
    @ParameterizedTest
    public void testOldLadderCursor(int count, String sort)
    throws Exception
    {
        verifyRedirect
        (
            "/?type=ladder&" + LADDER
                + "&ratingAnchor=1&idAnchor=2&count=" + count + "&page=1",
            "/ladder?" + LADDER + "&"
                + cursor(LadderSearchDAO.createTeamCursorPosition(1L, 2L), count)
                + sort
        );
    }

    @CsvSource
    ({
        "1, '', ''",
        "-1, '', '&sort=activeMembers'",
        "1, '&sortBy=MEMBERS', '&sort=-members'"
    })
    @ParameterizedTest
    public void testOldClanCursor(int pageDiff, String sortBy, String sort)
    throws Exception
    {
        verifyRedirect
        (
            "/?type=clan-search&cursorValue=1.53&idCursor=2&page=1&pageDiff="
                + pageDiff + sortBy,
            "/search/clans?"
                + cursor(Map.of("activeMembersMin", 1.53D, "id", 2L), pageDiff)
                + sort
        );
    }

    @Test
    public void testOldClanRangeParameters()
    throws Exception
    {
        verifyRedirect
        (
            "/?type=clan-search&minAvgRating=1&maxAvgRating=2"
                + "&minActiveMembers=3&maxActiveMembers=4"
                + "&minGamesPerActiveMemberPerDay=5"
                + "&maxGamesPerActiveMemberPerDay=6",
            "/search/clans?activeMembersMin=3&activeMembersMax=4"
                + "&avgRatingMin=1&avgRatingMax=2"
                + "&gamesPerActiveMemberPerDayMin=5"
                + "&gamesPerActiveMemberPerDayMax=6"
        );
    }

    @Test
    public void testOldVodParameters()
    throws Exception
    {
        verifyRedirect
        (
            "/?type=vod-search&minRating=1&maxRating=2&minDuration=3"
                + "&maxDuration=4&versusRace=ZERG&map=6",
            "/search/vods?raceVersus=ZERG&ratingMin=1&ratingMax=2"
                + "&durationMin=3&durationMax=4&mapId=6"
        );
    }

    @Test
    public void testOldTeamHistoryParameters()
    throws Exception
    {
        verifyRedirect
        (
            "/team/history?type=team-mmr&legacyUid=201-0-2-1.1.1"
                + "&legacyUid=202-1-1-2.3.4",
            "/team/history?teamLegacyUid=201-0-2-1.1.1"
                + "&teamLegacyUid=202-1-1-2.3.4"
        );
    }

}
