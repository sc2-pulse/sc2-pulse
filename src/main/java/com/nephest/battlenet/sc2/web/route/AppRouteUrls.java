// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import com.nephest.battlenet.sc2.model.QueueType;
import com.nephest.battlenet.sc2.model.TeamType;
import com.nephest.battlenet.sc2.web.util.WebContextUtil;
import org.springframework.stereotype.Component;

/**
 * Absolute canonical URLs of app routes for pages outside the app, e.g. the
 * sitemap.
 */
@Component
public class AppRouteUrls
{

    public static final String CHARACTER_PATH = "/character/";

    private final WebContextUtil webContextUtil;

    public AppRouteUrls(WebContextUtil webContextUtil)
    {
        this.webContextUtil = webContextUtil;
    }

    /**
     * @param path a path starting with "/"
     * @return the public URL of the path
     */
    private String absolute(String path)
    {
        // the public URL ends with "/"
        return webContextUtil.getPublicUrl() + path.substring(1);
    }

    /**
     * @return the canonical URL of the ladder's first page with all regions
     * and leagues
     */
    public String ladder(int season, QueueType queue, TeamType teamType)
    {
        UrlQuery query = new UrlQuery.Builder()
            .add("season", String.valueOf(season))
            .add("queue", queue.name())
            .add("teamType", teamType.name())
            .build();
        return absolute
        (
            AppRoute.LADDER.canonical(query)
                .orElseThrow()
                .withPath("/ladder")
        );
    }

    public String character(long characterId)
    {
        return absolute(CHARACTER_PATH + characterId);
    }

}
