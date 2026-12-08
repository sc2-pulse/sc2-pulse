// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.ObjectSchema;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import java.util.List;
import org.junit.jupiter.api.Test;

public class NullablePropertyCustomizerTest
{

    @Test
    public void whenPropertyIsNotRequired_thenMarkItNullable()
    {
        Schema<?> schema = new ObjectSchema()
            .addProperty("required", new StringSchema())
            .addProperty("optional", new IntegerSchema())
            .addProperty("optionalRef", new Schema<>().$ref("Other"))
            .required(List.of("required"));
        OpenAPI openApi = new OpenAPI()
            .components(new Components().addSchemas("Entity", schema));

        new NullablePropertyCustomizer().customise(openApi);

        assertNull(schema.getProperties().get("required").getNullable());
        assertTrue(schema.getProperties().get("optional").getNullable());
        Schema<?> optionalRef = schema.getProperties().get("optionalRef");
        assertTrue(optionalRef.getNullable());
        assertNull(optionalRef.get$ref());
        assertEquals(1, optionalRef.getAllOf().size());
        assertEquals
        (
            "#/components/schemas/Other",
            optionalRef.getAllOf().get(0).get$ref()
        );
    }

}
