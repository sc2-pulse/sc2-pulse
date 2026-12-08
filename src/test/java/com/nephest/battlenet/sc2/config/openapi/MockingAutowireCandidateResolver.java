// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import java.lang.annotation.Annotation;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.mockito.Mockito;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.config.DependencyDescriptor;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.context.annotation.ContextAnnotationAutowireCandidateResolver;
import org.springframework.core.ResolvableType;

/**
 * Resolves dependencies of project beans that have no candidate beans to
 * Mockito mocks(or empty collections). Used by {@link OpenApiDocsTestConfig},
 * where controllers are only inspected, never invoked.
 */
public class MockingAutowireCandidateResolver
extends ContextAnnotationAutowireCandidateResolver
{

    private static final String PROJECT_PACKAGE = "com.nephest.";
    private static final List<String> NOT_MOCKED_PACKAGES = List.of
    (
        "java.",
        "org.springframework.context.",
        "org.springframework.beans.",
        "org.springframework.core.",
        "jakarta.servlet."
    );

    private final DefaultListableBeanFactory beanFactory;
    private final Map<Class<?>, Object> mocks = new ConcurrentHashMap<>();

    public MockingAutowireCandidateResolver
    (
        DefaultListableBeanFactory beanFactory
    )
    {
        this.beanFactory = beanFactory;
        setBeanFactory(beanFactory);
    }

    @Override
    public Object getLazyResolutionProxyIfNecessary
    (
        DependencyDescriptor descriptor,
        String beanName
    )
    {
        Object proxy = super
            .getLazyResolutionProxyIfNecessary(descriptor, beanName);
        if(proxy != null || !isProjectBean(beanName) || isValue(descriptor))
            return proxy;

        Class<?> type = descriptor.getDependencyType();
        if(Collection.class.isAssignableFrom(type)
            || Map.class.isAssignableFrom(type))
            return emptyIfNoCandidates(descriptor.getResolvableType(), type);
        if(type.isPrimitive()
            || type == Optional.class
            || type == ObjectProvider.class
            || NOT_MOCKED_PACKAGES.stream().anyMatch(type.getName()::startsWith)
            || hasCandidates(type)) return null;

        return mocks.computeIfAbsent(type, Mockito::mock);
    }

    private boolean isProjectBean(String beanName)
    {
        if(beanName == null || !beanFactory.containsBean(beanName))
            return false;

        Class<?> type = beanFactory.getType(beanName, false);
        return type != null && type.getName().startsWith(PROJECT_PACKAGE);
    }

    private boolean hasCandidates(Class<?> type)
    {
        return beanFactory.getBeanNamesForType(type, true, false).length > 0;
    }

    private Object emptyIfNoCandidates(ResolvableType resolvable, Class<?> type)
    {
        Class<?> elementType = Map.class.isAssignableFrom(type)
            ? resolvable.asMap().getGeneric(1).resolve()
            : resolvable.asCollection().getGeneric(0).resolve();
        if(elementType == null || hasCandidates(elementType)) return null;
        if(Map.class.isAssignableFrom(type)) return Map.of();
        if(Set.class.isAssignableFrom(type)) return Set.of();
        return List.of();
    }

    private static boolean isValue(DependencyDescriptor descriptor)
    {
        return Arrays.stream(descriptor.getAnnotations())
            .map(Annotation::annotationType)
            .anyMatch(type->type == Value.class);
    }

}
