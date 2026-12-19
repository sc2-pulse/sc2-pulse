// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.nephest.battlenet.sc2.config.security.SC2PulseAuthority;
import com.nephest.battlenet.sc2.model.Region;
import com.nephest.battlenet.sc2.model.SocialMedia;
import java.util.List;
import org.springframework.lang.Nullable;

/**
 * Runtime values the frontend reads from the page shell. Build-time
 * constants go to the server constants snapshot instead.
 *
 * @param contextPath servlet context path, "" for the root
 * @param authenticatedName name of the authenticated user, null if anonymous
 * @param roles roles of the authenticated user, empty if anonymous
 * @param alternativeUpdateRegions regions updated via the alternative API
 * @param matchBatchSize matches per page
 * @param patchLastBuild build of the latest known patch, 0 if unknown
 * @param streamServices services the stream search uses
 * @param battleNetGlobalLoginEnabled whether the global BattleNet login (US,
 * EU, KR) is offered
 * @param playerComplaintPolicyLink the player complaint policy the report
 * form links to, null if not configured
 * @param followingMax players an account can follow
 * @param characterReportInfo the reports tab's values, null unless the user
 * is a moderator or an admin
 */
public record FrontendRuntimeConfig
(
    String contextPath,
    String applicationVersion,
    boolean debug,
    @Nullable String authenticatedName,
    List<SC2PulseAuthority> roles,
    long sessionTimeoutSeconds,
    List<Region> alternativeUpdateRegions,
    int matchBatchSize,
    long patchLastBuild,
    List<SocialMedia> streamServices,
    boolean battleNetGlobalLoginEnabled,
    @Nullable String playerComplaintPolicyLink,
    int followingMax,
    @Nullable FrontendCharacterReportInfo characterReportInfo
)
{}
