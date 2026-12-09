// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.contract;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.io.IOException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.MvcResult;

public class OpenApiResponseValidatorTest
{

    private static final String SPEC = """
        {
          "openapi": "3.0.1",
          "info": {"title": "test", "version": "1"},
          "paths": {
            "/api/items": {"get": {"responses": {"200": {
              "description": "OK",
              "content": {"*/*": {"schema": {
                "type": "array",
                "items": {"$ref": "#/components/schemas/Item"}
              }}}
            }}}},
            "/api/items?field=id": {"get": {"responses": {"200": {
              "description": "OK",
              "content": {"*/*": {"schema": {
                "type": "array",
                "items": {"type": "integer"}
              }}}
            }}}}
          },
          "components": {"schemas": {
            "Item": {
              "type": "object",
              "required": ["id"],
              "properties": {
                "id": {"type": "integer"},
                "name": {"type": "string", "nullable": true},
                "parent": {
                  "allOf": [{"$ref": "#/components/schemas/Parent"}],
                  "nullable": true
                }
              }
            },
            "Parent": {
              "type": "object",
              "properties": {"id": {"type": "integer"}}
            }
          }}
        }
        """;

    private final OpenApiResponseValidator validator =
        new OpenApiResponseValidator(SPEC);

    private static MvcResult result
    (
        String path,
        String query,
        int status,
        String body
    )
    throws IOException
    {
        return result(path, query, status, body, true);
    }

    private static MvcResult result
    (
        String path,
        String query,
        int status,
        String body,
        boolean handled
    )
    throws IOException
    {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
        // MockMvc sets it, the validator reads it
        request.setPathInfo(path);
        if(query != null)
        {
            request.setQueryString(query);
            for(String param : query.split("&"))
            {
                String[] nameValue = param.split("=", 2);
                request.addParameter
                (
                    nameValue[0],
                    nameValue.length > 1 ? nameValue[1] : ""
                );
            }
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write(body);
        MvcResult result = mock(MvcResult.class);
        when(result.getRequest()).thenReturn(request);
        when(result.getResponse()).thenReturn(response);
        if(handled) when(result.getHandler()).thenReturn(new Object());
        return result;
    }

    @ParameterizedTest
    @CsvSource
    ({
        "'[{\"id\": 1, \"name\": null}]',",
        "'[{\"id\": 1}]',",
        "'[{\"id\": 1, \"parent\": null}]',",
        "'[{\"id\": 1, \"parent\": {\"id\": 2}}]',",
        "'[1, 2]', field=id",
        "'[1, 2]', field=id&other=1"
    })
    public void whenBodyMatchesResolvedOperation_thenPass
    (
        String body,
        String query
    )
    {
        assertDoesNotThrow
        (
            ()->validator.match(result("/api/items", query, 200, body))
        );
    }

    @ParameterizedTest
    @CsvSource
    ({
        // wrong type
        "'[{\"id\": \"1\"}]',",
        "'[{\"id\": 1, \"parent\": {\"id\": \"x\"}}]',",
        // missing required property
        "'[{\"name\": \"a\"}]',",
        // undocumented property
        "'[{\"id\": 1, \"extra\": 1}]',",
        // ids only with the field=id condition
        "'[1, 2]',",
        "'[1, 2]', field=name",
        "'[{\"id\": 1}]', field=id"
    })
    public void whenBodyDoesNotMatchResolvedOperation_thenFail
    (
        String body,
        String query
    )
    {
        assertThrows
        (
            AssertionError.class,
            ()->validator.match(result("/api/items", query, 200, body))
        );
    }

    /*
        Every MockMvc IT uses the snapshot validator. Fail here, with the
        parser messages, rather than in all IT contexts.
     */
    @Test
    public void whenSnapshot_thenLoad()
    {
        assertDoesNotThrow(OpenApiResponseValidator::fromSnapshot);
    }

    @Test
    public void whenUndocumentedStatusOrPath_thenPass()
    {
        assertDoesNotThrow
        (
            ()->validator.match
            (
                result("/api/items", null, 400, "{\"error\": \"x\"}")
            )
        );
        assertDoesNotThrow
        (
            ()->validator.match(result("/api/hidden", null, 200, "{}"))
        );
        // responses of filters
        assertDoesNotThrow
        (
            ()->validator.match(result("/api/items", null, 200, "{}", false))
        );
    }

}
