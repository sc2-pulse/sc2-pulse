// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import com.nephest.battlenet.sc2.util.SpringUtil;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.parameters.Parameter;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import org.springdoc.core.customizers.ParameterCustomizer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.MethodParameter;
import org.springframework.core.convert.ConversionService;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ValueConstants;

/**
 * Rewrites enum parameters. Ignores Jackson annotations and uses {@code mvcConversionService}
 * instead. This is useful when there are multiple
 * {@link org.springframework.core.convert.ConversionService ConversionServices} or when Spring
 * MVC uses different conversion rules.
 */
@Component
public class EnumPropertyCustomizer
implements ParameterCustomizer
{

    private final ConversionService mvcConversionService;

    @Autowired
    public EnumPropertyCustomizer
    (
        @Qualifier("mvcConversionService") ConversionService mvcConversionService
    )
    {
        this.mvcConversionService = mvcConversionService;
    }

    @Override
    @SuppressWarnings({"unchecked", "rawtypes"})
    public Parameter customize(Parameter parameter, MethodParameter methodParameter)
    {
        Class<?> type = SpringUtil.getClass(methodParameter);
        if(!type.isEnum()) return parameter;

        List<String> enums = Arrays.stream(type.getEnumConstants())
            .map(e->mvcConversionService.convert(e, String.class))
            .collect(Collectors.toList());
        Schema schema = OpenApiUtil.getSchema(parameter);
        // Enums serialized as integers in JSON, see IntegerEnumModelConverter
        if("integer".equalsIgnoreCase(schema.getType()))
            schema = replaceWithStringSchema(parameter, schema, methodParameter);
        schema.setEnum(enums);
        return parameter;
    }

    private static Schema<String> replaceWithStringSchema
    (
        Parameter parameter,
        Schema<?> integerSchema,
        MethodParameter methodParameter
    )
    {
        StringSchema stringSchema = new StringSchema();
        stringSchema.setDescription(integerSchema.getDescription());
        stringSchema.setNullable(integerSchema.getNullable());
        if(parameter.getSchema().getItems() != null)
        {
            parameter.getSchema().setItems(stringSchema);
        }
        else
        {
            // The integer schema drops non-numeric defaults, restore them.
            RequestParam requestParam = methodParameter
                .getParameterAnnotation(RequestParam.class);
            if(requestParam != null
                && !requestParam.defaultValue().equals(ValueConstants.DEFAULT_NONE))
                stringSchema.setDefault(requestParam.defaultValue());
            parameter.setSchema(stringSchema);
        }
        return stringSchema;
    }

}
