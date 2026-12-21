// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import org.springframework.http.HttpStatus;

/**
 * What the app shell renders for a request besides the app (frontend
 * migration plan §11.4): the status, head tags and embedded route data.
 *
 * @param status the response status
 * @param title the title without the site name ({@code og:title})
 * @param description {@code meta description}, {@code og:description}
 * @param ogType {@code og:type}
 * @param canonicalUrl absolute canonical URL ({@code og:url}); null if the
 * page has none (invalid parameters, not found, cursor pages)
 * @param noindex {@code robots noindex} (cursor pages)
 * @param routeDataJson the route data block, embeddable JSON; null if none
 */
public record AppPage
(
    HttpStatus status,
    String title,
    String description,
    String ogType,
    String canonicalUrl,
    boolean noindex,
    String routeDataJson
)
{

    public static final String MODEL_ATTRIBUTE = "appPage";
    public static final String OG_TYPE_WEBSITE = "website";
    public static final String OG_TYPE_PROFILE = "profile";
    /**
     * The DOM event the frontend dispatches when a client navigation's page
     * is shown; the shell's analytics send a page view (§11.4 D1).
     */
    public static final String PAGE_SHOWN_EVENT = "sc2pulse:page-shown";

    /**
     * @return the {@code <title>} text
     */
    public String documentTitle()
    {
        return AppHeadTexts.documentTitle(title);
    }

}
