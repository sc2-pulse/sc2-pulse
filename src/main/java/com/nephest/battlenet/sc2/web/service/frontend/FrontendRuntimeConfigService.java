// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nephest.battlenet.sc2.Application;
import com.nephest.battlenet.sc2.config.Cron;
import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.model.local.Account;
import com.nephest.battlenet.sc2.model.local.dao.AccountDAO;
import com.nephest.battlenet.sc2.model.local.dao.EvidenceDAO;
import com.nephest.battlenet.sc2.model.local.ladder.dao.LadderMatchDAO;
import com.nephest.battlenet.sc2.service.AccountFollowingService;
import com.nephest.battlenet.sc2.web.service.SC2MetaService;
import com.nephest.battlenet.sc2.web.service.StatsService;
import com.nephest.battlenet.sc2.web.service.community.CommunityService;
import jakarta.servlet.ServletContext;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.lang.Nullable;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/**
 * Builds the {@link FrontendRuntimeConfig} of the current request. Rendered
 * by the page shell as a JSON block, see {@code layout/base.html}.
 */
@Service
public class FrontendRuntimeConfigService
{

    public static final String DEBUG_PROFILE = "dev";
    public static final String BLIZZARD_PROFILE = "blizzard";
    public static final String PLAYER_COMPLAINT_POLICY_LINK_PROPERTY =
        "com.nephest.battlenet.sc2.player.complaint.policy.link";
    public static final String LADDER_REGIONS_PROPERTY =
        "com.nephest.battlenet.sc2.ladder.regions";
    private static final Set<String> GLOBAL_LOGIN_REGIONS =
        Set.of("US", "EU", "KR");

    private final ServletContext servletContext;
    private final Environment environment;
    private final ObjectProvider<StatsService> statsService;
    private final LadderMatchDAO ladderMatchDAO;
    private final SC2MetaService sc2MetaService;
    private final CommunityService communityService;
    private final ObjectMapper objectMapper;
    private final AccountFollowingService accountFollowingService;
    private final EvidenceDAO evidenceDAO;
    private final AccountDAO accountDAO;
    private final Duration sessionTimeout;

    @Autowired
    public FrontendRuntimeConfigService
    (
        ServletContext servletContext,
        Environment environment,
        ObjectProvider<StatsService> statsService,
        LadderMatchDAO ladderMatchDAO,
        SC2MetaService sc2MetaService,
        CommunityService communityService,
        ObjectMapper objectMapper,
        AccountFollowingService accountFollowingService,
        EvidenceDAO evidenceDAO,
        AccountDAO accountDAO,
        @Value("${server.servlet.session.timeout:30m}") Duration sessionTimeout
    )
    {
        this.servletContext = servletContext;
        this.environment = environment;
        this.statsService = statsService;
        this.ladderMatchDAO = ladderMatchDAO;
        this.sc2MetaService = sc2MetaService;
        this.communityService = communityService;
        this.objectMapper = objectMapper;
        this.accountFollowingService = accountFollowingService;
        this.evidenceDAO = evidenceDAO;
        this.accountDAO = accountDAO;
        this.sessionTimeout = sessionTimeout;
    }

    public FrontendRuntimeConfig getConfig()
    {
        List<SC2PulseAuthority> roles = getRoles();
        return new FrontendRuntimeConfig
        (
            servletContext.getContextPath(),
            Application.VERSION,
            Arrays.asList(environment.getActiveProfiles())
                .contains(DEBUG_PROFILE),
            getAuthenticatedName(),
            roles,
            sessionTimeout.toSeconds(),
            statsService.stream()
                .flatMap(service->service.getAlternativeRegions().stream())
                .sorted()
                .toList(),
            ladderMatchDAO.getResultsPerPage(),
            sc2MetaService.getPatches().isEmpty()
                ? 0
                : sc2MetaService.getPatches().get(0).getPatch().getBuild(),
            communityService.getStreamServices().stream().sorted().toList(),
            isBattleNetGlobalLoginEnabled(),
            environment.getProperty(PLAYER_COMPLAINT_POLICY_LINK_PROPERTY),
            accountFollowingService.getFollowingMax(),
            roles.contains(SC2PulseAuthority.MODERATOR)
                || roles.contains(SC2PulseAuthority.ADMIN)
                    ? getCharacterReportInfo()
                    : null
        );
    }

    /*
        The moderators' reports tab, formerly rendered by home.html. Only for
        the roles that see the tab: the mod tags are a query.
     */
    private FrontendCharacterReportInfo getCharacterReportInfo()
    {
        return new FrontendCharacterReportInfo
        (
            evidenceDAO.getRequiredVotes(),
            Cron.getNextCharacterReportUpdateTime(),
            accountDAO.findByRole(SC2PulseAuthority.MODERATOR).stream()
                .map(Account::getBattleTag)
                .toList()
        );
    }

    /*
        The global BattleNet OAuth registration serves the US, EU and KR
        regions. Legacy fragments/main-section :: login.
     */
    private boolean isBattleNetGlobalLoginEnabled()
    {
        if(!environment.acceptsProfiles(Profiles.of(BLIZZARD_PROFILE)))
            return false;

        String regions = environment.getProperty(LADDER_REGIONS_PROPERTY, "");
        return Arrays.stream(regions.split(","))
            .map(String::trim)
            .anyMatch(GLOBAL_LOGIN_REGIONS::contains);
    }

    /**
     * @return {@link #getConfig()} as JSON that is safe to embed in a
     * {@code script} element
     */
    public String getConfigJson()
    throws JsonProcessingException
    {
        return toEmbeddableJson(objectMapper, getConfig());
    }

    /**
     * @return the value as JSON that is safe to embed in a {@code script}
     * element
     */
    static String toEmbeddableJson(ObjectMapper objectMapper, Object value)
    throws JsonProcessingException
    {
        // "<" only occurs in JSON strings, where the escape is equivalent.
        return objectMapper.writeValueAsString(value)
            .replace("<", "\\u003c");
    }

    @Nullable
    private static String getAuthenticatedName()
    {
        Authentication authentication = getUserAuthentication();
        return authentication == null ? null : authentication.getName();
    }

    /*
        The roles that templates check with sec:authorize, in enum order.
        Other authorities, e.g. OAuth2 scopes, are not roles.
     */
    private static List<SC2PulseAuthority> getRoles()
    {
        Authentication authentication = getUserAuthentication();
        if(authentication == null) return List.of();

        Set<String> authorities = authentication.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .collect(Collectors.toSet());
        return Arrays.stream(SC2PulseAuthority.values())
            .filter(role->authorities.contains(role.getAuthority()))
            .toList();
    }

    @Nullable
    static Authentication getUserAuthentication()
    {
        Authentication authentication =
            SecurityContextHolder.getContext().getAuthentication();
        return authentication == null
            || !authentication.isAuthenticated()
            || authentication instanceof AnonymousAuthenticationToken
                ? null
                : authentication;
    }

}
