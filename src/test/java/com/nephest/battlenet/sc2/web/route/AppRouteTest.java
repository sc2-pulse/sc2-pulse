// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Path;
import java.util.Optional;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

public class AppRouteTest
{

    /** The frontend runs the same cases: both sides write one form. */
    public static final Path SHARED_CASES =
        Path.of("src/main/frontend/test/fixtures/canonical-urls.json");

    public static Stream<Arguments> sharedCases()
    throws IOException
    {
        JsonNode cases = new ObjectMapper()
            .readTree(SHARED_CASES.toFile())
            .get("cases");
        return StreamSupport.stream(cases.spliterator(), false)
            .map(testCase->{
                String query = testCase.get("query").asText();
                String canonical = testCase.get("canonical").isNull()
                    ? null
                    : testCase.get("canonical").asText();
                String normalized = testCase.has("normalized")
                    ? testCase.get("normalized").asText()
                    : canonical != null ? canonical : query;
                return Arguments.of
                (
                    testCase.get("route").asText(),
                    query,
                    canonical,
                    normalized
                );
            });
    }

    @MethodSource("sharedCases")
    @ParameterizedTest(name = "{0}: {1}")
    public void testSharedCase
    (
        String routeId,
        String query,
        String canonical,
        String normalized
    )
    {
        AppRoute route = AppRoute.fromId(routeId).orElseThrow();
        UrlQuery urlQuery = UrlQuery.parse(query);

        assertEquals
        (
            canonical,
            route.canonical(urlQuery).map(UrlQuery::encode).orElse(null)
        );
        assertEquals(normalized, route.normalize(urlQuery).encode());
    }

    @Test
    public void testTeamHistoryUidCount()
    {
        UrlQuery.Builder builder = new UrlQuery.Builder();
        for(int i = 0; i < AppRouteRules.TEAM_LEGACY_UID_COUNT_MAX; i++)
            builder.add("teamLegacyUid", "201-0-2-1.1." + i);
        UrlQuery max = builder.build();
        assertEquals(max, AppRoute.TEAM_HISTORY.canonical(max).orElseThrow());

        UrlQuery tooMany = builder
            .add("teamLegacyUid", "201-0-2-1.1.x")
            .build();
        assertEquals(tooMany, AppRoute.TEAM_HISTORY.normalize(tooMany));
        assertEquals(Optional.empty(), AppRoute.TEAM_HISTORY.canonical(tooMany));
    }

    @Test
    public void testFormEncoding()
    {
        UrlQuery query = UrlQuery.parse("a=x+y%2Bz&b&=c&&d=%E2%82%AC");

        assertEquals("a=x+y%2Bz&b=&=c&d=%E2%82%AC", query.encode());
        assertEquals("/path", UrlQuery.EMPTY.withPath("/path"));
    }

}
