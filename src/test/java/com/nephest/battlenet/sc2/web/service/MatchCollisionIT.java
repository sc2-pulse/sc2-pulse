// Copyright (C) 2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.BaseLeagueTier;
import com.nephest.battlenet.sc2.model.BaseMatch;
import com.nephest.battlenet.sc2.model.PlayerCharacterNaturalId;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardMatch;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardTest;
import com.nephest.battlenet.sc2.model.local.PlayerCharacter;
import com.nephest.battlenet.sc2.model.local.SeasonGenerator;
import com.nephest.battlenet.sc2.model.local.dao.PlayerCharacterDAO;
import com.nephest.battlenet.sc2.model.local.ladder.LadderMatch;
import com.nephest.battlenet.sc2.model.util.SC2Pulse;
import com.nephest.battlenet.sc2.model.validation.CursorNavigableResult;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.convert.ConversionService;
import org.springframework.data.domain.KeysetScrollPosition;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import reactor.util.function.Tuple2;
import reactor.util.function.Tuples;

@BlizzardTest
@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase
public class MatchCollisionIT
{

    private static final Region REGION = Region.KR;
    private static final String MAP_NAME = "Ladder LE";
    private static final int CHARACTER_COUNT = 4;

    @Autowired private MatchService matchService;
    @Autowired private PlayerCharacterDAO playerCharacterDAO;
    @Autowired private SeasonGenerator seasonGenerator;
    @Autowired private JdbcTemplate template;
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper objectMapper;

    @Autowired @Qualifier("mvcConversionService")
    private ConversionService mvcConversionService;

    private OffsetDateTime now;
    private List<PlayerCharacter> characters;

    @BeforeEach
    public void beforeEach()
    {
        now = SC2Pulse.offsetDateTime().withOffsetSameInstant(ZoneOffset.UTC)
            .truncatedTo(ChronoUnit.SECONDS);
        seasonGenerator.generateDefaultSeason
        (
            List.of(REGION),
            List.of(BaseLeague.LeagueType.BRONZE),
            List.of(QueueType.LOTV_1V1),
            TeamType.ARRANGED,
            BaseLeagueTier.LeagueTierType.FIRST,
            CHARACTER_COUNT
        );
        template.update("DELETE FROM team_state");
        characters = playerCharacterDAO.find(new HashSet<>(
            template.queryForList(
                "SELECT id FROM player_character", Long.class)))
            .stream()
            .sorted(Comparator.comparing(PlayerCharacter::getId))
            .toList();
    }

    private void createTeamState
    (
        int characterIndex,
        OffsetDateTime stateTimestamp,
        int rating
    )
    {
        template.update
        (
            """
            INSERT INTO team_state
            (team_id, "timestamp", division_id, games, rating, region_rank)
            SELECT team.id, ?, team.division_id, 1, ?, 1
            FROM team
            INNER JOIN team_member ON team.id = team_member.team_id
            WHERE player_character_id = ?
            """,
            stateTimestamp,
            rating,
            characters.get(characterIndex).getId()
        );
    }

    /**
     * @param ratings ratings of characters in index order, {@code null} skips
     * the team state
     */
    private void createTeamStates
    (
        OffsetDateTime matchDate,
        Integer... ratings
    )
    {
        for(int i = 0; i < ratings.length; i++)
            if(ratings[i] != null)
                createTeamState(i, matchDate.plusMinutes(5), ratings[i]);
    }

    /**
     * @param decisions decisions of characters in index order
     */
    private void save1v1Matches
    (
        OffsetDateTime matchDate,
        BaseMatch.Decision... decisions
    )
    {
        List<Tuple2<BlizzardMatch, PlayerCharacterNaturalId>> matches =
            new ArrayList<>();
        for(int i = 0; i < decisions.length; i++)
            matches.add(Tuples.of
            (
                new BlizzardMatch
                (
                    matchDate,
                    BaseMatch.MatchType._1V1,
                    MAP_NAME,
                    decisions[i]
                ),
                characters.get(i)
            ));
        matchService.saveMatchesSync(matches);
    }

    private void updateMatchMeta()
    {
        matchService.updateMeta(
            new UpdateContext(now.toInstant(), now.toInstant()));
    }

    private List<LadderMatch> findMatches(OffsetDateTime matchDate)
    throws Exception
    {
        String characterIds = characters.stream()
            .map(character->String.valueOf(character.getId()))
            .collect(Collectors.joining(","));
        return WebServiceTestUtil.getObject
        (
            mvc,
            objectMapper,
            new TypeReference<CursorNavigableResult<List<LadderMatch>>>(){},
            "/api/character-matches?limit=100&characterId=" + characterIds
        )
            .result()
            .stream()
            .filter(match->match.getMatch().getDate().isEqual(matchDate))
            .toList();
    }

    private Set<Set<Long>> findParticipantIds(OffsetDateTime matchDate)
    throws Exception
    {
        return findMatches(matchDate).stream()
            .map(MatchCollisionIT::getParticipantIds)
            .collect(Collectors.toSet());
    }

    private CursorNavigableResult<List<LadderMatch>> findMatchPage
    (
        String cursorName,
        KeysetScrollPosition cursor
    )
    throws Exception
    {
        MockHttpServletRequestBuilder request = get("/api/character-matches")
            .queryParam("limit", "1");
        characters.forEach(character->request
            .queryParam("characterId", String.valueOf(character.getId())));
        if(cursor != null) request.queryParam
        (
            cursorName,
            mvcConversionService.convert(cursor, String.class)
        );
        return objectMapper.readValue
        (
            mvc.perform(request)
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(),
            new TypeReference<>(){}
        );
    }

    private static Set<Long> getParticipantIds(LadderMatch match)
    {
        return match.getParticipants().stream()
            .map(participant->participant.getParticipant()
                .getPlayerCharacterId())
            .collect(Collectors.toSet());
    }

    private Set<Long> characterIds(int... indexes)
    {
        return Arrays.stream(indexes)
            .mapToObj(i->characters.get(i).getId())
            .collect(Collectors.toSet());
    }

    private static BaseMatch.Decision[] parseDecisions(String decisions)
    {
        return Arrays.stream(decisions.split(" "))
            .map(BaseMatch.Decision::valueOf)
            .toArray(BaseMatch.Decision[]::new);
    }

    private static Integer[] parseRatings(String ratings)
    {
        return Arrays.stream(ratings.split(" "))
            .map(rating->rating.equals("null") ? null : Integer.valueOf(rating))
            .toArray(Integer[]::new);
    }

    @Test
    public void whenGamesCollide_thenSplitThemByRatingProximity()
    throws Exception
    {
        OffsetDateTime matchDate = now.minusMinutes(30);
        createTeamStates(matchDate, 3000, 3050, 5000, 4980);
        Set<Set<Long>> expectedParticipantIds =
            Set.of(characterIds(0, 1), characterIds(2, 3));
        //the same history is fetched repeatedly
        for(int i = 0; i < 2; i++)
        {
            save1v1Matches
            (
                matchDate,
                BaseMatch.Decision.WIN,
                BaseMatch.Decision.LOSS,
                BaseMatch.Decision.WIN,
                BaseMatch.Decision.LOSS
            );
            updateMatchMeta();
            assertEquals(expectedParticipantIds, findParticipantIds(matchDate));
        }
    }

    @CsvSource
    ({
        "WIN LOSS WIN LOSS, 3000 3010 3020 3030",
        "WIN LOSS WIN LOSS, 3000 5000 3020 5050",
        "WIN LOSS WIN LOSS, 3000 3050 5000 null",
        "WIN WIN WIN LOSS, 3000 3050 5000 4980"
    })
    @ParameterizedTest
    public void whenPairingIsUnclear_thenDontSplit
    (
        String decisions,
        String ratings
    )
    throws Exception
    {
        OffsetDateTime matchDate = now.minusMinutes(30);
        createTeamStates(matchDate, parseRatings(ratings));
        save1v1Matches(matchDate, parseDecisions(decisions));
        updateMatchMeta();
        assertEquals
        (
            Set.of(characterIds(0, 1, 2, 3)),
            findParticipantIds(matchDate)
        );
    }

    @Test
    public void whenSplitMatchesAreOnDifferentPages_thenFindAllOfThem()
    throws Exception
    {
        OffsetDateTime matchDate = now.minusMinutes(30);
        createTeamStates(matchDate, 3000, 3050, 5000, 4980);
        save1v1Matches
        (
            matchDate,
            BaseMatch.Decision.WIN,
            BaseMatch.Decision.LOSS,
            BaseMatch.Decision.WIN,
            BaseMatch.Decision.LOSS
        );
        updateMatchMeta();

        CursorNavigableResult<List<LadderMatch>> first =
            findMatchPage(null, null);
        CursorNavigableResult<List<LadderMatch>> second =
            findMatchPage("after", first.navigation().after());
        assertEquals
        (
            Set.of(characterIds(0, 1), characterIds(2, 3)),
            Set.of
            (
                getParticipantIds(first.result().get(0)),
                getParticipantIds(second.result().get(0))
            )
        );
        assertEquals
        (
            first.result().get(0).getMatch().getId(),
            findMatchPage("before", second.navigation().before())
                .result().get(0).getMatch().getId()
        );
    }

}
