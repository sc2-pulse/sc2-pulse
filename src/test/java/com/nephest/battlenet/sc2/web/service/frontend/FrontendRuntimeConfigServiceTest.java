// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.EvidenceDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderMatchDAO;
import com.nephest.battlenet.sc2.service.AccountFollowingService;
import com.nephest.battlenet.sc2.web.service.SC2MetaService;
import com.nephest.battlenet.sc2.web.service.StatsService;
import com.nephest.battlenet.sc2.web.service.community.CommunityService;
import jakarta.servlet.ServletContext;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mock.env.MockEnvironment;

@ExtendWith(MockitoExtension.class)
public class FrontendRuntimeConfigServiceTest
{

    @Mock
    private ServletContext servletContext;

    @Mock
    private ObjectProvider<StatsService> statsService;

    @Mock
    private LadderMatchDAO ladderMatchDAO;

    @Mock
    private SC2MetaService sc2MetaService;

    @Mock
    private CommunityService communityService;

    @Mock
    private AccountFollowingService accountFollowingService;

    @Mock
    private EvidenceDAO evidenceDAO;

    @Mock
    private AccountDAO accountDAO;

    @CsvSource
    ({
        "blizzard, 'US,EU,KR,CN', true",
        "blizzard, ' CN, KR', true",
        "blizzard, CN, false",
        "blizzard, '', false",
        "dev, 'US,EU,KR,CN', false"
    })
    @ParameterizedTest
    public void testBattleNetGlobalLogin
    (
        String profile,
        String regions,
        boolean expectedEnabled
    )
    {
        when(statsService.stream()).thenReturn(Stream.of());
        when(sc2MetaService.getPatches()).thenReturn(List.of());
        when(communityService.getStreamServices()).thenReturn(Set.of());
        MockEnvironment environment = new MockEnvironment()
            .withProperty
            (
                FrontendRuntimeConfigService.LADDER_REGIONS_PROPERTY,
                regions
            );
        environment.setActiveProfiles(profile);
        FrontendRuntimeConfigService service = new FrontendRuntimeConfigService
        (
            servletContext,
            environment,
            statsService,
            ladderMatchDAO,
            sc2MetaService,
            communityService,
            new ObjectMapper(),
            accountFollowingService,
            evidenceDAO,
            accountDAO,
            Duration.ofMinutes(30)
        );

        assertEquals
        (
            expectedEnabled,
            service.getConfig().battleNetGlobalLoginEnabled()
        );
    }

}
