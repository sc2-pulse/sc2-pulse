// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

public class ViteManifestTest
{

    private static final String MANIFEST = """
        {
          "index.ts": {
            "file": "assets/index-a1.js",
            "name": "index",
            "src": "index.ts",
            "isEntry": true,
            "imports": ["_react-b2.js", "_shared-c3.js"],
            "dynamicImports": ["features/stats/index.ts"],
            "css": ["assets/index-d4.css"]
          },
          "_react-b2.js": {
            "file": "assets/react-b2.js",
            "name": "react"
          },
          "_shared-c3.js": {
            "file": "assets/shared-c3.js",
            "name": "shared",
            "imports": ["_react-b2.js", "_ui-e5.js"],
            "css": ["assets/shared-f6.css"]
          },
          "_ui-e5.js": {
            "file": "assets/ui-e5.js",
            "name": "ui",
            "imports": ["_shared-c3.js"],
            "css": ["assets/ui-g7.css"]
          },
          "features/stats/index.ts": {
            "file": "assets/stats-h8.js",
            "src": "features/stats/index.ts",
            "isDynamicEntry": true
          }
        }
        """;

    private static Map<String, ViteChunk> readManifest()
    throws IOException
    {
        return ViteManifest.read
        (
            new ByteArrayInputStream(MANIFEST.getBytes(StandardCharsets.UTF_8))
        );
    }

    @Test
    public void whenEntryHasTransitiveImports_thenPreloadThemAndCollectCss()
    throws IOException
    {
        ViteManifest manifest = new ViteManifest(readManifest(), "");

        assertEquals
        (
            new ViteEntry
            (
                "assets/index-a1.js",
                List.of
                (
                    "assets/index-d4.css",
                    "assets/shared-f6.css",
                    "assets/ui-g7.css"
                ),
                // dynamic imports are loaded on demand, not preloaded
                List.of
                (
                    "assets/react-b2.js",
                    "assets/shared-c3.js",
                    "assets/ui-e5.js"
                )
            ),
            manifest.getEntry("index.ts")
        );
    }

    @Test
    public void whenUnknownEntry_thenThrow()
    throws IOException
    {
        ViteManifest manifest = new ViteManifest(readManifest(), "");

        assertThrows
        (
            IllegalArgumentException.class,
            ()->manifest.getEntry("missing.ts")
        );
    }

}
