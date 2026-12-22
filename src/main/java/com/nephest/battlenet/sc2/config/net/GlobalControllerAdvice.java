// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.net;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.Set;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.util.WebUtils;

@ControllerAdvice
public class GlobalControllerAdvice
{

    public static final String THEME_COOKIE_NAME = "theme";
    /** Explicit choices, the cookie's values. */
    public static final Set<String> THEMES = Set.of("light", "dark");
    /**
     * Follows the browser's color scheme: no cookie, i.e. new visitors and
     * users who chose it (the frontend deletes the cookie).
     */
    public static final String THEME_DEVICE = "device";
    public static final String API_PREFIX = "/api/";

    @ModelAttribute(THEME_COOKIE_NAME)
    public String theme(HttpServletRequest request)
    {
        if(request.getRequestURI().startsWith(API_PREFIX)) return null;

        return Optional.ofNullable(WebUtils.getCookie(request, THEME_COOKIE_NAME))
            .map(Cookie::getValue)
            .filter(THEMES::contains)
            .orElse(THEME_DEVICE);
    }

}
