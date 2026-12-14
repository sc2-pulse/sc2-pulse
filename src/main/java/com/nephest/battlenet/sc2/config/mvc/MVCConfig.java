// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.mvc;

import com.nephest.battlenet.sc2.web.service.frontend.ViteManifest;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.web.WebProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.AsyncSupportConfigurer;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.VersionResourceResolver;
import org.springframework.web.servlet.resource.WebJarsResourceResolver;

@Configuration
public class MVCConfig
implements WebMvcConfigurer
{

    private static final Logger LOG = LoggerFactory.getLogger(MVCConfig.class);

    private final WebProperties webProperties;

    public MVCConfig(WebProperties webProperties)
    {
        this.webProperties = webProperties;
    }

    @Autowired
    private List<HandlerMethodArgumentResolver> customArgumentResolvers;

    @Value("${com.nephest.battlenet.sc2.cors.allowed-origin-patterns:#{''}}")
    private List<String> corsAllowedOriginPatterns;

    @Autowired
    @Qualifier("asyncTaskExecutor")
    private ThreadPoolTaskExecutor asyncTaskExecutor;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry)
    {
        CacheControl cacheControl = CacheControl.maxAge(Duration.ofDays(365)).mustRevalidate();

        //Vite build output. File names are content hashed already and chunks
        //import each other by them. A version suffix on the entry would make
        //the browser load it twice: lazy chunks import the unsuffixed name.
        String viteRoot = ViteManifest.BASE_PATH.substring("/static/".length());
        registry.addResourceHandler(ViteManifest.BASE_PATH + "**")
            .addResourceLocations
            (
                Arrays.stream(webProperties.getResources().getStaticLocations())
                    .map(location->location + viteRoot)
                    .toArray(String[]::new)
            )
            .setCacheControl(cacheControl)
            .resourceChain(true);

        //add /static prefix to static resource URLs
        registry.addResourceHandler("/static/**")
            .addResourceLocations(webProperties.getResources().getStaticLocations())
            .setCacheControl(cacheControl)
            .resourceChain(true)
            .addResolver(new VersionResourceResolver().addContentVersionStrategy("/**"));

        registry.addResourceHandler("/webjars/**")
            .addResourceLocations("classpath:/META-INF/resources/webjars/")
            .setCacheControl(cacheControl)
            .resourceChain(true)
            .addResolver(new WebJarsResourceResolver());
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/static/script/shared/**")
            .allowedOrigins("*")
            .allowedMethods("GET", "OPTIONS")
            .allowedHeaders("*");

        if(!corsAllowedOriginPatterns.isEmpty())
        {
            registry.addMapping("/api/**")
                .allowedOriginPatterns(corsAllowedOriginPatterns.toArray(String[]::new))
                .allowedMethods("*")
                .allowedHeaders("*")
                .maxAge(3600)
                .allowCredentials(false);
            LOG.info("Registered global CORS API patterns : {}", corsAllowedOriginPatterns);
        }

    }

    @Override
    public void addArgumentResolvers(@NotNull List<HandlerMethodArgumentResolver> argumentResolvers)
    {
        argumentResolvers.addAll(customArgumentResolvers);
    }

    @Override
    public void configureAsyncSupport(AsyncSupportConfigurer configurer)
    {
        configurer.setTaskExecutor(asyncTaskExecutor);
    }
}
