// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.contract;

import org.springframework.boot.test.autoconfigure.web.servlet.MockMvcBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Every auto-configured MockMvc validates its responses against the OpenAPI
 * snapshot the frontend types are generated from. Response shapes that drift
 * from the snapshot fail the test that produced them.
 */
@Configuration
public class OpenApiContractTestConfig
{

    // The snapshot is static, parse it once per JVM, not per context.
    private static final OpenApiResponseValidator VALIDATOR =
        OpenApiResponseValidator.fromSnapshot();

    @Bean
    public MockMvcBuilderCustomizer openApiResponseValidationCustomizer()
    {
        return builder->builder.alwaysExpect(VALIDATOR);
    }

}
