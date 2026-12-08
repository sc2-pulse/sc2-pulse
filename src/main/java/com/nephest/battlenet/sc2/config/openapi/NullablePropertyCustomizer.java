// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.media.ComposedSchema;
import io.swagger.v3.oas.models.media.Schema;
import java.util.Map;
import java.util.Set;
import org.springdoc.core.customizers.OpenApiCustomizer;

/**
 * Marks all non-required component schema properties as nullable. Jackson
 * serializes null fields by default, so a non-required property can be
 * {@code null}, not only absent. Primitive fields that are not marked as
 * required are marked as nullable too, which is a safe over-approximation.
 */
public class NullablePropertyCustomizer
implements OpenApiCustomizer
{

    @Override
    public void customise(OpenAPI openApi)
    {
        if(openApi.getComponents() == null
            || openApi.getComponents().getSchemas() == null) return;

        openApi.getComponents().getSchemas().values()
            .forEach(NullablePropertyCustomizer::customize);
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void customize(Schema<?> schema)
    {
        Map<String, Schema> properties = schema.getProperties();
        if(properties == null) return;

        Set<String> required = schema.getRequired() == null
            ? Set.of()
            : Set.copyOf(schema.getRequired());
        properties.replaceAll((name, property)->required.contains(name)
            ? property
            : nullable(property));
    }

    private static Schema<?> nullable(Schema<?> property)
    {
        if(property.get$ref() == null)
        {
            property.setNullable(true);
            return property;
        }

        // OpenAPI 3.0 ignores $ref siblings, wrap it
        ComposedSchema wrapper = new ComposedSchema();
        wrapper.addAllOfItem(new Schema<>().$ref(property.get$ref()));
        wrapper.setNullable(true);
        wrapper.setDescription(property.getDescription());
        return wrapper;
    }

}
