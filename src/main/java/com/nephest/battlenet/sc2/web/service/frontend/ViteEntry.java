// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import java.util.List;

/**
 * Resolved Vite entry point. All paths are relative to
 * {@link ViteManifest#BASE_PATH}.
 *
 * @param file entry script
 * @param css CSS files of the entry and of all chunks it imports
 * @param preloads scripts of all chunks the entry imports, transitively
 */
public record ViteEntry
(
    String file,
    List<String> css,
    List<String> preloads
)
{
}
