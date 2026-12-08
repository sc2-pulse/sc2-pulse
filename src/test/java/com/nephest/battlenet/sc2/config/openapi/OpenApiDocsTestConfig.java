// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import io.swagger.v3.oas.annotations.Hidden;
import org.springdoc.core.configuration.SpringDocConfiguration;
import org.springdoc.core.configuration.SpringDocSecurityConfiguration;
import org.springdoc.core.properties.SpringDocConfigProperties;
import org.springdoc.webmvc.core.configuration.MultipleOpenApiSupportConfiguration;
import org.springdoc.webmvc.core.configuration.SpringDocWebMvcConfiguration;
import org.springframework.beans.factory.config.BeanDefinition;
import org.springframework.beans.factory.config.BeanFactoryPostProcessor;
import org.springframework.beans.factory.support.BeanDefinitionRegistry;
import org.springframework.beans.factory.support.BeanDefinitionRegistryPostProcessor;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.http.HttpMessageConvertersAutoConfiguration;
import org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration;
import org.springframework.boot.autoconfigure.web.servlet.DispatcherServletAutoConfiguration;
import org.springframework.boot.autoconfigure.web.servlet.WebMvcAutoConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.core.env.Profiles;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.core.type.filter.AnnotationTypeFilter;
import org.springframework.web.bind.annotation.RestController;

/**
 * Docs-only context: all non-hidden REST controllers regardless of profiles,
 * springdoc and the project's OpenAPI/conversion config, mocked dependencies,
 * no DB. The resulting OpenAPI spec doesn't depend on active profiles or
 * credentials.
 * <p>
 * Intentionally has no stereotype annotation, so {@code AllTestConfig}
 * component scanning doesn't pick it up. Use it directly as a
 * {@code @SpringBootTest} class.
 * </p>
 */
@ImportAutoConfiguration
({
    JacksonAutoConfiguration.class,
    HttpMessageConvertersAutoConfiguration.class,
    DispatcherServletAutoConfiguration.class,
    WebMvcAutoConfiguration.class,
    SpringDocConfiguration.class,
    SpringDocConfigProperties.class,
    SpringDocSecurityConfiguration.class,
    SpringDocWebMvcConfiguration.class,
    MultipleOpenApiSupportConfiguration.class
})
@ComponentScan
({
    "com.nephest.battlenet.sc2.config.openapi",
    "com.nephest.battlenet.sc2.config.convert"
})
public class OpenApiDocsTestConfig
{

    public static final String CONTROLLER_PACKAGE =
        "com.nephest.battlenet.sc2.web.controller";

    @Bean
    public static BeanFactoryPostProcessor mockingAutowireCandidateResolver()
    {
        return beanFactory->
        {
            DefaultListableBeanFactory factory =
                (DefaultListableBeanFactory) beanFactory;
            factory.setAutowireCandidateResolver
            (
                new MockingAutowireCandidateResolver(factory)
            );
        };
    }

    @Bean
    public static BeanDefinitionRegistryPostProcessor controllerRegistrar()
    {
        return new BeanDefinitionRegistryPostProcessor()
        {
            @Override
            public void postProcessBeanDefinitionRegistry
            (
                BeanDefinitionRegistry registry
            )
            {
                ClassPathScanningCandidateComponentProvider scanner =
                    new ClassPathScanningCandidateComponentProvider
                    (
                        false,
                        new AllProfilesEnvironment()
                    );
                scanner.addIncludeFilter
                (
                    new AnnotationTypeFilter(RestController.class)
                );
                scanner.addExcludeFilter
                (
                    new AnnotationTypeFilter(Hidden.class)
                );
                for(BeanDefinition definition
                    : scanner.findCandidateComponents(CONTROLLER_PACKAGE))
                    registry.registerBeanDefinition
                    (
                        definition.getBeanClassName(),
                        definition
                    );
            }
        };
    }

    /**
     * Makes {@code @Profile} conditions of scanned controllers always match.
     */
    private static class AllProfilesEnvironment
    extends StandardEnvironment
    {

        @Override
        public boolean acceptsProfiles(Profiles profiles)
        {
            return true;
        }

    }

}
