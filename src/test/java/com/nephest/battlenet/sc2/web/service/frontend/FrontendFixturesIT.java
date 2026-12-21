// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.nephest.battlenet.sc2.config.openapi.OpenApiDocsTestConfig;
import com.nephest.battlenet.sc2.config.openapi.SpringDocConfig;
import com.nephest.battlenet.sc2.model.BasePlayerCharacter;
import com.nephest.battlenet.sc2.model.PlayerCharacterNaturalId;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.SocialMedia;
import com.nephest.battlenet.sc2.model.blizzard.BlizzardBaseTeam;
import com.nephest.battlenet.sc2.model.local.Evidence;
import com.nephest.battlenet.sc2.model.local.PlayerCharacterReport;
import com.nephest.battlenet.sc2.model.local.ProPlayer;
import com.nephest.battlenet.sc2.model.local.SocialMediaLink;
import com.nephest.battlenet.sc2.model.local.dao.ClanDAO;
import com.nephest.battlenet.sc2.model.local.dao.MatchDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderCharacterDAO;
import com.nephest.battlenet.sc2.model.util.ModelUtil;
import com.nephest.battlenet.sc2.web.controller.ClanController;
import com.nephest.battlenet.sc2.web.controller.TeamController;
import com.nephest.battlenet.sc2.web.controller.group.TeamGroupArgumentResolver;
import com.nephest.battlenet.sc2.web.route.AppRoute;
import com.nephest.battlenet.sc2.web.route.AppView;
import com.nephest.battlenet.sc2.web.service.ClanService;
import com.nephest.battlenet.sc2.web.service.ProPlayerService;
import com.nephest.battlenet.sc2.web.service.community.CommunityService;
import com.nephest.battlenet.sc2.web.util.FormatUtil;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * Generates the committed backend snapshots used by the frontend build and
 * fails when they drift from the backend.
 * <ul>
 *     <li>{@link #OPENAPI_SNAPSHOT}: the internal OpenAPI spec, input for
 *     generated API types.</li>
 *     <li>{@link #CONSTANTS_SNAPSHOT}: server constants the frontend needs at
 *     build time.</li>
 * </ul>
 * Regenerate with {@value #UPDATE_COMMAND}.
 * <p>
 * Uses the docs-only {@link OpenApiDocsTestConfig} context: the spec covers all
 * controllers regardless of active profiles, no DB is needed.
 * </p>
 */
@SpringBootTest(classes = OpenApiDocsTestConfig.class)
@TestPropertySource("classpath:application.properties")
public class FrontendFixturesIT
{

    public static final Path OPENAPI_SNAPSHOT =
        Path.of("src/main/frontend/api/openapi.json");
    public static final Path CONSTANTS_SNAPSHOT =
        Path.of("src/main/frontend/core/config/server-constants.json");
    public static final String SNAPSHOT_VERSION = "snapshot";
    public static final String UPDATE_PROPERTY = "fixtures.update";
    public static final String UPDATE_COMMAND =
        "mvn verify -Dit.test=FrontendFixturesIT -D"
            + UPDATE_PROPERTY + "=true";

    // Sorted keys keep snapshots stable and diffs readable.
    private static final ObjectMapper SNAPSHOT_MAPPER = new ObjectMapper()
        .enable(SerializationFeature.INDENT_OUTPUT)
        .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS);

    @Autowired
    private WebApplicationContext context;

    @Test
    public void openApiSnapshot()
    throws Exception
    {
        String json = MockMvcBuilders.webAppContextSetup(context)
            .build()
            .perform(get("/v3/api-docs/" + SpringDocConfig.INTERNAL_GROUP))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
        Map<String, Object> spec = SNAPSHOT_MAPPER
            .readValue(json, new TypeReference<>(){});
        // Environment and release specific, would drift on every release.
        spec.remove("servers");
        @SuppressWarnings("unchecked")
        Map<String, Object> info = (Map<String, Object>) spec.get("info");
        // required by OpenAPI, the response validator rejects specs without it
        info.put("version", SNAPSHOT_VERSION);

        verifySnapshot(OPENAPI_SNAPSHOT, spec);
    }

    @Test
    public void serverConstantsSnapshot()
    throws IOException
    {
        Map<String, Object> constants = Map.ofEntries
        (
            Map.entry("teamIdCountMax", TeamController.TEAMS_LIMIT),
            Map.entry
            (
                "teamLegacyUidCountMax",
                TeamGroupArgumentResolver.LEGACY_UIDS_MAX
            ),
            Map.entry
            (
                "lastTeamLegacyUidCountMax",
                TeamController.LAST_TEAM_IN_GROUP_LEGACY_UID_COUNT_MAX
            ),
            Map.entry("matchDurationOffset", MatchDAO.DURATION_OFFSET),
            Map.entry("matchDurationMax", MatchDAO.DURATION_MAX),
            Map.entry("matchTtlDays", MatchDAO.TTL_DAYS),
            Map.entry("matchUpdatedTtlDays", MatchDAO.UPDATED_TTL_DAYS),
            Map.entry("clanStatsDepthDays", ClanDAO.CLAN_STATS_DEPTH_DAYS),
            Map.entry
            (
                "clanMinAdditionalCursorFilter",
                ClanController.MIN_ADDITIONAL_CURSOR_FILTER
            ),
            Map.entry
            (
                "clanMaxAdditionalCursorFilter",
                ClanController.MAX_ADDITIONAL_CURSOR_FILTER
            ),
            Map.entry("clanStatsMinMembers", ClanDAO.CLAN_STATS_MIN_MEMBERS),
            Map.entry
            (
                "clanStatsUpdateFrameDays",
                ClanService.STATS_UPDATE_FRAME.toDays()
            ),
            Map.entry
            (
                "clanCursors",
                Arrays.stream(ClanDAO.Cursor.values())
                    .map(cursor->Map.of
                    (
                        "name", cursor.getName(),
                        "field", cursor.getField()
                    ))
                    .toList()
            ),
            Map.entry("fakeName", BasePlayerCharacter.DEFAULT_FAKE_NAME),
            Map.entry
            (
                "defaultHashSuffix",
                BasePlayerCharacter.DEFAULT_HASH_SUFFIX
            ),
            Map.entry
            (
                "proPlayerEditAllowedLinkTypes",
                ProPlayerService.PLAYER_EDIT_ALLOWED_SOCIAL_MEDIA.stream()
                    .map(Enum::name)
                    .sorted()
                    .toList()
            ),
            Map.entry
            (
                "currentFeaturedTeamMaxDurationOffsetMillis",
                CommunityService.CURRENT_FEATURED_TEAM_MAX_DURATION_OFFSET
                    .toMillis()
            ),
            Map.entry
            (
                "featuredStreamSkilledSlotCount",
                CommunityService.FEATURED_STREAM_SKILLED_SLOT_COUNT
            ),
            Map.entry
            (
                "streamSortings",
                Arrays.stream(CommunityService.StreamSorting.values())
                    .map(sorting->Map.of
                    (
                        "name", sorting.getName(),
                        "field", sorting.getField()
                    ))
                    .toList()
            ),
            Map.entry
            (
                "regionNames",
                Arrays.stream(Region.values())
                    .collect(Collectors.toMap(Enum::name, Region::getName))
            ),
            Map.entry("teamRatingMax", BlizzardBaseTeam.RATING_MAX),
            Map.entry
            (
                "characterCurrentStatsTeamFormatName",
                LadderCharacterDAO.CURRENT_STATS_QUEUE_TYPE
                    .getTeamFormat()
                    .getName()
            ),
            Map.entry
            (
                "toonHandleRegexp",
                PlayerCharacterNaturalId.TOON_HANDLE_REGEXP
            ),
            Map.entry
            (
                "clanMemberInactiveAfterWords",
                new FormatUtil()
                    .formatWords(ClanService.CLAN_MEMBER_INACTIVE_AFTER)
            ),
            Map.entry
            (
                "publicReportTypes",
                Arrays.stream
                (
                    PlayerCharacterReport.PlayerCharacterReportType.values()
                )
                    .filter
                    (
                        PlayerCharacterReport.PlayerCharacterReportType
                            ::isPublic
                    )
                    .map(type->Map.of
                    (
                        "name", type.name(),
                        "description", type.getDescription()
                    ))
                    .toList()
            ),
            Map.entry("evidenceMaxLength", Evidence.MAX_LENGTH),
            Map.entry("proPlayerNameLengthMax", ProPlayer.NAME_LENGTH_MAX),
            Map.entry("proPlayerEarningsMin", ProPlayer.EARNINGS_MIN),
            Map.entry("proPlayerEarningsMax", ProPlayer.EARNINGS_MAX),
            Map.entry
            (
                "proPlayerBirthdayAgeYearsMin",
                ProPlayer.BIRTHDAY_AGE_YEARS_MIN
            ),
            Map.entry
            (
                "proPlayerBirthdayAgeYearsMax",
                ProPlayer.BIRTHDAY_AGE_YEARS_MAX
            ),
            Map.entry("notBlankRegexp", ModelUtil.VALIDATION_REGEXP_NOT_BLANK),
            Map.entry
            (
                "socialMediaLinkUrlMaxLength",
                SocialMediaLink.URL_MAX_LENGTH
            ),
            Map.entry
            (
                "proPlayerEditLinkRegexp",
                ProPlayerService.PLAYER_EDIT_ALLOWED_SOCIAL_MEDIA_REGEXP
            ),
            // the names the edit form's link title lists, in enum order
            Map.entry
            (
                "proPlayerEditAllowedLinkNames",
                ProPlayerService.PLAYER_EDIT_ALLOWED_SOCIAL_MEDIA.stream()
                    .map(SocialMedia::getName)
                    .toList()
            ),
            // the URL parameters of the app's routes, in canonical order
            Map.entry
            (
                "appRouteParameters",
                Arrays.stream(AppRoute.values())
                    .collect(Collectors.toMap
                    (
                        AppRoute::getId,
                        AppRoute::getParameters
                    ))
            ),
            Map.entry
            (
                "appViews",
                Arrays.stream(AppView.values())
                    .collect(Collectors.toMap
                    (
                        AppView::getId,
                        view->Map.of
                        (
                            "title", view.getTitle(),
                            "description", view.getDescription()
                        )
                    ))
            ),
            Map.entry("siteName", AppHeadTexts.SITE_NAME),
            Map.entry("pageShownEvent", AppPage.PAGE_SHOWN_EVENT),
            // the codes ProPlayer#country accepts (CountryAlpha2Validator)
            Map.entry
            (
                "countryCodes",
                Locale.getISOCountries(Locale.IsoCountryCode.PART1_ALPHA2)
                    .stream()
                    .sorted()
                    .toList()
            )
        );

        verifySnapshot(CONSTANTS_SNAPSHOT, constants);
    }

    private static void verifySnapshot(Path path, Object content)
    throws IOException
    {
        String expected = SNAPSHOT_MAPPER.writeValueAsString(content) + "\n";
        if(Boolean.getBoolean(UPDATE_PROPERTY))
        {
            Files.createDirectories(path.getParent());
            Files.writeString(path, expected, StandardCharsets.UTF_8);
            return;
        }

        assertTrue
        (
            Files.exists(path),
            path + " not found. Generate it with " + UPDATE_COMMAND
        );
        assertEquals
        (
            expected,
            Files.readString(path, StandardCharsets.UTF_8),
            path + " is out of date. Regenerate it with " + UPDATE_COMMAND
        );
    }

}
