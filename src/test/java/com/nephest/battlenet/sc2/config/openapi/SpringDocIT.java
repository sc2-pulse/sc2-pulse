// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nephest.battlenet.sc2.config.AllTestConfig;
import com.nephest.battlenet.sc2.extension.AutoConfigureDatabase;
import com.nephest.battlenet.sc2.model.QueueType;
import io.swagger.v3.core.util.Json;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.Schema;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(classes = AllTestConfig.class)
@AutoConfigureMockMvc
@TestPropertySource("classpath:application.properties")
@AutoConfigureDatabase(AutoConfigureDatabase.ExecutionPhase.CLASS)
public class SpringDocIT
{

    private static final String PUBLIC_PATH = "/api/seasons";
    // class-level and method-level @InternalApi
    private static final Set<String> INTERNAL_PATHS = Set.of
    (
        "/api/my/common",
        "/api/season/state/{to}/{period}"
    );
    // @Hidden stays hidden everywhere
    private static final String HIDDEN_PATH = "/api/season/list";

    @Autowired
    private MockMvc mvc;

    private OpenAPI getDocs(String url)
    throws Exception
    {
        return Json.mapper().readValue
        (
            mvc.perform(get(url))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(),
            OpenAPI.class
        );
    }

    @Test
    public void whenPublicDocs_thenExcludeInternalApi()
    throws Exception
    {
        Set<String> paths = getDocs("/v3/api-docs").getPaths().keySet();

        assertTrue(paths.contains(PUBLIC_PATH));
        INTERNAL_PATHS.forEach(path->assertFalse(paths.contains(path), path));
        assertFalse(paths.contains(HIDDEN_PATH));
    }

    @Test
    public void whenInternalDocs_thenIncludePublicAndInternalApi()
    throws Exception
    {
        Set<String> paths = getDocs
        (
            "/v3/api-docs/" + SpringDocConfig.INTERNAL_GROUP
        )
            .getPaths()
            .keySet();

        assertTrue(paths.contains(PUBLIC_PATH));
        INTERNAL_PATHS.forEach(path->assertTrue(paths.contains(path), path));
        assertFalse(paths.contains(HIDDEN_PATH));
    }

    @Test
    @SuppressWarnings("rawtypes")
    public void whenInternalDocs_thenMarkOnlyThemNullable()
    throws Exception
    {
        Schema<?> internalAccount = getDocs
        (
            "/v3/api-docs/" + SpringDocConfig.INTERNAL_GROUP
        )
            .getComponents()
            .getSchemas()
            .get("Account");
        Schema<?> publicAccount = getDocs("/v3/api-docs")
            .getComponents()
            .getSchemas()
            .get("Account");

        Map<String, Schema> internalProperties =
            internalAccount.getProperties();
        assertTrue(internalAccount.getRequired().contains("partition"));
        assertNull(internalProperties.get("partition").getNullable());
        assertTrue(internalAccount.getRequired().contains("battleTag"));
        assertNull(internalProperties.get("battleTag").getNullable());
        assertTrue(internalProperties.get("hidden").getNullable());
        // the public docs are not affected
        assertNull
        (
            publicAccount.getProperties().get("hidden").getNullable()
        );
    }

    @ParameterizedTest
    @SuppressWarnings("rawtypes")
    @ValueSource(strings =
        {"/v3/api-docs", "/v3/api-docs/" + SpringDocConfig.INTERNAL_GROUP})
    public void whenIntegerJsonValueEnum_thenBodyIdsAndParameterNames
    (
        String url
    )
    throws Exception
    {
        OpenAPI docs = getDocs(url);

        Map<String, Schema> leagueProperties = docs.getComponents()
            .getSchemas()
            .get("League")
            .getProperties();
        Schema<?> queueType = leagueProperties.get("queueType");
        assertEquals("integer", queueType.getType());
        assertEquals("int32", queueType.getFormat());
        assertEquals
        (
            Arrays.stream(QueueType.values())
                .map(QueueType::getId)
                .toList(),
            queueType.getEnum()
        );

        // request parameters bind enum names
        Schema<?> queueParameter = docs.getPaths()
            .get("/api/character-teams")
            .getGet()
            .getParameters()
            .stream()
            .filter(parameter->parameter.getName().equals("queue"))
            .findAny()
            .orElseThrow()
            .getSchema()
            .getItems();
        assertEquals("string", queueParameter.getType());
        assertEquals
        (
            Arrays.stream(QueueType.values()).map(Enum::name).toList(),
            queueParameter.getEnum()
        );
    }

}
