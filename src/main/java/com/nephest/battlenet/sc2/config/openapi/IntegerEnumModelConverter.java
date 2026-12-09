// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.introspect.AnnotatedMember;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.core.util.Json;
import io.swagger.v3.oas.models.media.IntegerSchema;
import io.swagger.v3.oas.models.media.Schema;
import java.util.Arrays;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Documents enums serialized as integers via {@code @JsonValue}, e.g.
 * {@code QueueType}, as integer enums. The default resolver documents their
 * values as strings. Applies to the JSON body schemas of all docs groups;
 * request parameters bind enum names and are rewritten by
 * {@link EnumPropertyCustomizer}.
 */
@Component
public class IntegerEnumModelConverter
implements ModelConverter
{

    private static final Map<Class<?>, String> INTEGER_FORMATS = Map.of
    (
        int.class, "int32",
        Integer.class, "int32",
        long.class, "int64",
        Long.class, "int64"
    );

    @Override
    public Schema<?> resolve
    (
        AnnotatedType type,
        ModelConverterContext context,
        Iterator<ModelConverter> chain
    )
    {
        if(!chain.hasNext()) return null;

        // Resolve first to keep the schema annotations of the property.
        Schema<?> schema = chain.next().resolve(type, context, chain);
        if(schema == null || schema.getEnum() == null) return schema;

        JavaType javaType = Json.mapper().constructType(type.getType());
        if(!javaType.isEnumType()) return schema;

        AnnotatedMember jsonValue = Json.mapper()
            .getSerializationConfig()
            .introspect(javaType)
            .findJsonValueAccessor();
        if(jsonValue == null) return schema;

        String format = INTEGER_FORMATS.get(jsonValue.getRawType());
        if(format == null) return schema;

        return toIntegerEnum
        (
            schema,
            format,
            javaType.getRawClass(),
            jsonValue
        );
    }

    /*
        A new schema rather than an updated one: the serializer uses the
        declared item type of StringSchema's enum.
     */
    private static Schema<?> toIntegerEnum
    (
        Schema<?> schema,
        String format,
        Class<?> enumClass,
        AnnotatedMember jsonValue
    )
    {
        List<Number> values = Arrays.stream(enumClass.getEnumConstants())
            .map(constant->(Number) jsonValue.getValue(constant))
            .toList();
        IntegerSchema integerSchema = new IntegerSchema();
        integerSchema.setFormat(format);
        integerSchema.setEnum(values);
        integerSchema.setTitle(schema.getTitle());
        integerSchema.setDescription(schema.getDescription());
        integerSchema.setNullable(schema.getNullable());
        integerSchema.setDeprecated(schema.getDeprecated());
        integerSchema.setReadOnly(schema.getReadOnly());
        integerSchema.setWriteOnly(schema.getWriteOnly());
        integerSchema.setExtensions(schema.getExtensions());
        // Setting null marks the example as set, serializing it as null.
        if(schema.getExample() != null)
            integerSchema.setExample(schema.getExample());
        if(schema.getDefault() != null)
            integerSchema.setDefault(schema.getDefault());
        return integerSchema;
    }

}
