// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.util.List;

/**
 * A chunk entry of the Vite build manifest.
 *
 * @param file output file path relative to the build output dir
 * @param imports manifest keys of statically imported chunks
 * @param css output CSS file paths relative to the build output dir
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ViteChunk
(
    String file,
    List<String> imports,
    List<String> css
)
{

    public ViteChunk
    {
        imports = imports == null ? List.of() : List.copyOf(imports);
        css = css == null ? List.of() : List.copyOf(css);
    }

}
