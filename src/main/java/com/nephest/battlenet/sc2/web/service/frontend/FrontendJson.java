// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * JSON blocks the app shell embeds for the frontend
 * ({@code <script type="application/json">}).
 */
public final class FrontendJson
{

    private FrontendJson(){}

    /**
     * Serializes a value for a {@code script} element. The HTML parser ends
     * the element at {@code </script} and changes state at {@code <!--}; every
     * {@code <} is escaped, so values (user names, clan tags) can't end it.
     * {@code <} only occurs in JSON strings, where {@code \u003c} is
     * equivalent: {@code JSON.parse} returns the same value.
     *
     * @return the value as JSON that is safe to embed in a {@code script}
     * element
     */
    public static String toEmbeddableJson
    (
        ObjectMapper objectMapper,
        Object value
    )
    throws JsonProcessingException
    {
        return objectMapper.writeValueAsString(value)
            .replace("<", "\\u003c");
    }

}
