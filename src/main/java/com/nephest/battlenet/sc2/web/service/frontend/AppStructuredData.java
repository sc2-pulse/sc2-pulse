// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Schema.org structured data (JSON-LD) of the app's views (frontend migration
 * plan §8). Only facts the page shows: search engines penalize others.
 */
public final class AppStructuredData
{

    private static final String CONTEXT = "https://schema.org";

    private AppStructuredData(){}

    /**
     * @param name the page's name in the trail
     * @param url the page's absolute canonical URL
     */
    public record Breadcrumb(String name, String url){}

    private static Map<String, Object> node(String type)
    {
        Map<String, Object> node = new LinkedHashMap<>();
        node.put("@type", type);
        return node;
    }

    /**
     * @return the JSON-LD document of a page's nodes
     */
    public static Map<String, Object> document(List<Map<String, Object>> nodes)
    {
        Map<String, Object> document = new LinkedHashMap<>();
        document.put("@context", CONTEXT);
        document.put("@graph", nodes);
        return document;
    }

    /**
     * The site and its publisher, for the home page.
     */
    public static List<Map<String, Object>> site(String homeUrl, String logoUrl)
    {
        String organizationId = homeUrl + "#organization";
        Map<String, Object> site = node("WebSite");
        site.put("name", AppHeadTexts.SITE_NAME);
        site.put("url", homeUrl);
        site.put("publisher", Map.of("@id", organizationId));

        Map<String, Object> organization = node("Organization");
        organization.put("@id", organizationId);
        organization.put("name", AppHeadTexts.SITE_NAME);
        organization.put("url", homeUrl);
        organization.put("logo", logoUrl);
        return List.of(site, organization);
    }

    /**
     * @param trail from the home page to the page itself
     */
    public static Map<String, Object> breadcrumbs(List<Breadcrumb> trail)
    {
        List<Map<String, Object>> items = new ArrayList<>();
        for(Breadcrumb breadcrumb : trail)
        {
            Map<String, Object> item = node("ListItem");
            item.put("position", items.size() + 1);
            item.put("name", breadcrumb.name());
            item.put("item", breadcrumb.url());
            items.add(item);
        }
        Map<String, Object> list = node("BreadcrumbList");
        list.put("itemListElement", items);
        return list;
    }

    /**
     * A character view's page about its player: the names, team and clan of
     * the view's title.
     *
     * @param member a {@code LadderTeamMember}
     * @param pageUrl the shown tab's canonical URL
     * @param profileUrl the character's canonical URL
     */
    public static Map<String, Object> profilePage
    (
        JsonNode member,
        String pageUrl,
        String profileUrl
    )
    {
        Map<String, Object> person = node("Person");
        person.put("@id", profileUrl + "#player");
        person.put("name", AppHeadTexts.characterName(member));
        AppHeadTexts.inGameName(member)
            .ifPresent(name->person.put("alternateName", name));
        person.put("url", profileUrl);
        List<Map<String, Object>> teams = AppHeadTexts.teamTags(member).stream()
            .map(tag->{
                Map<String, Object> team = node("Organization");
                team.put("name", tag);
                return team;
            })
            .toList();
        if(!teams.isEmpty()) person.put("memberOf", teams);

        Map<String, Object> page = node("ProfilePage");
        page.put("url", pageUrl);
        page.put("mainEntity", person);
        return page;
    }

}
