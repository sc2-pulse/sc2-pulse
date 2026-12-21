// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.route;

import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * An ordered URL query with repeated names, form encoded like the frontend's
 * {@code URLSearchParams}, so both sides write the same strings.
 *
 * @param params the name/value pairs in URL order
 */
public record UrlQuery(List<Map.Entry<String, String>> params)
{

    public static final UrlQuery EMPTY = new UrlQuery(List.of());

    public UrlQuery
    {
        params = List.copyOf(params);
    }

    /**
     * @param query a form encoded query without "?", may be null or empty
     */
    public static UrlQuery parse(String query)
    {
        if(query == null || query.isEmpty()) return EMPTY;

        List<Map.Entry<String, String>> params = new ArrayList<>();
        for(String pair : query.split("&"))
        {
            if(pair.isEmpty()) continue;

            int separator = pair.indexOf('=');
            String name = separator < 0 ? pair : pair.substring(0, separator);
            String value = separator < 0 ? "" : pair.substring(separator + 1);
            params.add(Map.entry(decode(name), decode(value)));
        }
        return new UrlQuery(params);
    }

    /**
     * @param parameterMap a servlet parameter map, names in request order
     */
    public static UrlQuery of(Map<String, String[]> parameterMap)
    {
        Builder builder = new Builder();
        parameterMap.forEach(builder::addAll);
        return builder.build();
    }

    private static String decode(String value)
    {
        return URLDecoder.decode(value, StandardCharsets.UTF_8);
    }

    private static String encode(String value)
    {
        return URLEncoder.encode(value, StandardCharsets.UTF_8);
    }

    public List<String> getAll(String name)
    {
        return params.stream()
            .filter(param->param.getKey().equals(name))
            .map(Map.Entry::getValue)
            .toList();
    }

    public boolean has(String name)
    {
        return params.stream().anyMatch(param->param.getKey().equals(name));
    }

    public boolean hasAny(Collection<String> names)
    {
        return params.stream().anyMatch(param->names.contains(param.getKey()));
    }

    public boolean isEmpty()
    {
        return params.isEmpty();
    }

    /**
     * @return the parameters with matching names, in order
     */
    public UrlQuery filter(Predicate<String> name)
    {
        return new UrlQuery
        (
            params.stream()
                .filter(param->name.test(param.getKey()))
                .toList()
        );
    }

    public UrlQuery append(UrlQuery other)
    {
        List<Map.Entry<String, String>> all = new ArrayList<>(params);
        all.addAll(other.params());
        return new UrlQuery(all);
    }

    /**
     * @return the form encoded query without "?", empty if there are no
     * parameters
     */
    public String encode()
    {
        return params.stream()
            .map(param->encode(param.getKey()) + "=" + encode(param.getValue()))
            .collect(Collectors.joining("&"));
    }

    /**
     * @return {@code path}, with "?" and the encoded query unless it's empty
     */
    public String withPath(String path)
    {
        return isEmpty() ? path : path + "?" + encode();
    }

    public static class Builder
    {

        private final List<Map.Entry<String, String>> params =
            new ArrayList<>();

        public Builder add(String name, String value)
        {
            params.add(Map.entry
            (
                Objects.requireNonNull(name),
                Objects.requireNonNull(value)
            ));
            return this;
        }

        public Builder addAll(String name, String[] values)
        {
            for(String value : values) add(name, value == null ? "" : value);
            return this;
        }

        public Builder addAll(String name, Collection<String> values)
        {
            for(String value : values) add(name, value);
            return this;
        }

        public boolean isEmpty()
        {
            return params.isEmpty();
        }

        public UrlQuery build()
        {
            return new UrlQuery(params);
        }

    }

}
