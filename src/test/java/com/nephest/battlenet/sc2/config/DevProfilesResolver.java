// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config;

import org.springframework.core.env.StandardEnvironment;
import org.springframework.test.context.ActiveProfilesResolver;
import org.springframework.util.StringUtils;

/**
 * Adds the {@code dev} profile to the profiles of the environment
 * ({@code SPRING_PROFILES_ACTIVE} or {@code -Dspring.profiles.active}).
 * Fixed profiles of {@code @ActiveProfiles} replace them instead, which
 * always disables tests of optional features, e.g. {@code @DiscordTest}.
 */
public class DevProfilesResolver
implements ActiveProfilesResolver
{

    @Override
    public String[] resolve(Class<?> testClass)
    {
        String[] profiles = new StandardEnvironment().getActiveProfiles();
        if(profiles.length == 0) profiles = new String[]{"default"};
        return StringUtils.addStringToArray(profiles, "dev");
    }

}
