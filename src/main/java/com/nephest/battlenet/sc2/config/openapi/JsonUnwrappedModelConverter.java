// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.introspect.AnnotatedMember;
import com.fasterxml.jackson.databind.introspect.BeanPropertyDefinition;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.core.util.Json;
import io.swagger.v3.oas.models.media.Schema;
import java.util.Iterator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;

/**
 * Adds the properties of {@code @JsonUnwrapped} members to the documented
 * model, like Jackson serializes them. swagger-core skips them when the
 * unwrapped type is a referenced model itself, e.g. {@code PopulationState}
 * of {@code LadderTeam}.
 */
@Component
public class JsonUnwrappedModelConverter
implements ModelConverter
{

    private static final String COMPONENT_REF_PREFIX = "#/components/schemas/";

    @Override
    public Schema<?> resolve
    (
        AnnotatedType type,
        ModelConverterContext context,
        Iterator<ModelConverter> chain
    )
    {
        if(!chain.hasNext()) return null;

        Schema<?> schema = chain.next().resolve(type, context, chain);
        if(schema == null) return null;

        JavaType javaType = Json.mapper().constructType(type.getType());
        if(javaType.isContainerType() || javaType.isPrimitive()) return schema;

        Schema<?> model = findModel(schema, context);
        if(model == null) return schema;

        List<BeanPropertyDefinition> properties = Json.mapper()
            .getSerializationConfig()
            .introspect(javaType)
            .findProperties();
        Set<String> ownNames = properties.stream()
            .filter(property->findUnwrapped(property).isEmpty())
            .map(BeanPropertyDefinition::getName)
            .collect(Collectors.toSet());
        properties.forEach
        (
            property->unwrap(property, model, ownNames, context)
        );
        return schema;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void unwrap
    (
        BeanPropertyDefinition property,
        Schema model,
        Set<String> ownNames,
        ModelConverterContext context
    )
    {
        Optional<JsonUnwrapped> unwrapped = findUnwrapped(property);
        if(unwrapped.isEmpty()) return;

        AnnotatedMember member = property.getPrimaryMember();
        Schema<?> unwrappedModel = findModel
        (
            context.resolve(new AnnotatedType(member.getType())),
            context
        );
        if(unwrappedModel == null || unwrappedModel.getProperties() == null)
            return;

        if(model.getProperties() != null)
            model.getProperties().remove(property.getName());
        String prefix = unwrapped.get().prefix();
        String suffix = unwrapped.get().suffix();
        unwrappedModel.getProperties().forEach((name, propertySchema)->
        {
            String unwrappedName = prefix + name + suffix;
            // the model's own properties win, e.g. LadderTeam.id
            if(ownNames.contains(unwrappedName)) return;

            model.addProperty(unwrappedName, propertySchema);
            // absent when the unwrapped object is null
            if(model.getRequired() != null)
                model.getRequired().remove(unwrappedName);
        });
    }

    private static Optional<JsonUnwrapped> findUnwrapped
    (
        BeanPropertyDefinition property
    )
    {
        return Stream.of(property.getGetter(), property.getField())
            .filter(Objects::nonNull)
            .map(member->member.getAnnotation(JsonUnwrapped.class))
            .filter(Objects::nonNull)
            .filter(JsonUnwrapped::enabled)
            .findFirst();
    }

    private static Schema<?> findModel
    (
        Schema<?> schema,
        ModelConverterContext context
    )
    {
        if(schema == null) return null;
        if(schema.get$ref() == null)
            return schema.getProperties() != null ? schema : null;

        return schema.get$ref().startsWith(COMPONENT_REF_PREFIX)
            ? context.getDefinedModels()
                .get(schema.get$ref().substring(COMPONENT_REF_PREFIX.length()))
            : null;
    }

}
