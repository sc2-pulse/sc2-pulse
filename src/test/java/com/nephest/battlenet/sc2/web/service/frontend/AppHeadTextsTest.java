// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.model.BaseLeague;
import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.web.route.AppView;
import java.io.IOException;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

public class AppHeadTextsTest
{

    /** The frontend runs the same cases: both sides render one head. */
    public static final Path SHARED_CASES =
        Path.of("src/main/frontend/test/fixtures/head-texts.json");

    public static Stream<Arguments> sharedCases()
    throws IOException
    {
        JsonNode cases = new ObjectMapper()
            .readTree(SHARED_CASES.toFile())
            .get("cases");
        return StreamSupport.stream(cases.spliterator(), false)
            .map(testCase->Arguments.of
            (
                testCase.get("kind").asText(),
                testCase.get("name").asText(),
                testCase
            ));
    }

    private static List<JsonNode> list(JsonNode node)
    {
        List<JsonNode> list = new ArrayList<>();
        node.forEach(list::add);
        return list;
    }

    private static <T> List<T> values(JsonNode node, Function<String, T> parser)
    {
        return list(node).stream().map(JsonNode::asText).map(parser).toList();
    }

    private static AppView view(JsonNode testCase)
    {
        return AppView.fromId(testCase.get("tab").asText()).orElseThrow();
    }

    /**
     * @return the title and the description (null if the case has none)
     */
    private static String[] head(String kind, JsonNode testCase)
    {
        return switch(kind)
        {
            case "character" -> new String[]
            {
                AppHeadTexts.characterTitle
                (
                    testCase.get("member"),
                    view(testCase)
                ),
                AppHeadTexts.characterDescription(testCase.get("member"))
            };
            case "group" -> new String[]
            {
                AppHeadTexts.groupTitle(testCase.get("group"), view(testCase)),
                AppHeadTexts.groupDescription(testCase.get("group"))
            };
            case "versus" ->
            {
                String title = AppHeadTexts.versusTitle
                (
                    list(testCase.get("clans1")),
                    list(testCase.get("teams1")),
                    list(testCase.get("clans2")),
                    list(testCase.get("teams2"))
                );
                yield new String[]
                {
                    title,
                    AppHeadTexts.versusDescription(title)
                };
            }
            case "teamHistory" ->
            {
                List<JsonNode> teams = AppHeadTexts
                    .sortTeamsByRating(list(testCase.get("teams")));
                yield new String[]
                {
                    AppHeadTexts.teamHistoryTitle(teams),
                    AppHeadTexts.teamHistoryDescription(teams.size())
                };
            }
            case "ladder" ->
            {
                QueueType queue =
                    QueueType.valueOf(testCase.get("queue").asText());
                TeamType teamType =
                    TeamType.valueOf(testCase.get("teamType").asText());
                Optional<String> seasonName = AppHeadTexts.seasonName
                (
                    list(testCase.get("seasons")),
                    testCase.get("season").asInt(),
                    Instant.ofEpochMilli(testCase.get("now").asLong())
                );
                yield new String[]
                {
                    AppHeadTexts.ladderTitle
                    (
                        view(testCase), queue, teamType, seasonName
                    ),
                    AppHeadTexts.ladderDescription
                    (
                        view(testCase),
                        queue,
                        teamType,
                        values(testCase.get("regions"), Region::valueOf),
                        values
                        (
                            testCase.get("leagues"),
                            BaseLeague.LeagueType::valueOf
                        ),
                        seasonName
                    )
                };
            }
            case "online" -> new String[]
            {
                AppHeadTexts.onlineTitle
                (
                    testCase.get("to").asLong(),
                    AppHeadTexts.OnlinePeriod
                        .valueOf(testCase.get("period").asText())
                ),
                null
            };
            default -> throw new IllegalArgumentException("Unknown " + kind);
        };
    }

    @MethodSource("sharedCases")
    @ParameterizedTest(name = "{0}: {1}")
    public void testSharedCase(String kind, String name, JsonNode testCase)
    {
        String[] head = head(kind, testCase);
        assertEquals(testCase.get("title").asText(), head[0]);
        if(testCase.has("description"))
            assertEquals(testCase.get("description").asText(), head[1]);
    }

}
