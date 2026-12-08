// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.openapi;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks endpoints used by the SC2 Pulse frontend that are not part of the
 * public API. They are excluded from the public OpenAPI docs and included in
 * the {@link SpringDocConfig#INTERNAL_GROUP internal} group that is used for
 * frontend code generation.
 */
@Target({ElementType.TYPE, ElementType.METHOD})
@Retention(RetentionPolicy.RUNTIME)
public @interface InternalApi
{
}
