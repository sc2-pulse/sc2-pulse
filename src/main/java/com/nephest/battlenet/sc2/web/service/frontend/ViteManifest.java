// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.web.service.frontend;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.ResourceLoader;
import org.springframework.stereotype.Service;

/**
 * Resolves Vite entry points to the hashed files of the frontend build, or
 * to the Vite dev server when
 * {@code com.nephest.battlenet.sc2.frontend.dev-server-url} is set.
 * Used by the {@code fragments/vite} template fragment.
 */
@Service
public class ViteManifest
{

    public static final String BASE_PATH = "/static/app/";
    public static final String MANIFEST_LOCATION =
        "classpath:/static/app/manifest.json";

    private static final TypeReference<Map<String, ViteChunk>> MANIFEST_TYPE =
        new TypeReference<>(){};

    private final String devServerUrl;
    private final Map<String, ViteChunk> chunks;

    @Autowired
    public ViteManifest
    (
        ResourceLoader resourceLoader,
        @Value("${com.nephest.battlenet.sc2.frontend.dev-server-url:}")
        String devServerUrl
    )
    {
        this
        (
            devServerUrl.isBlank()
                ? read(resourceLoader.getResource(MANIFEST_LOCATION))
                : Map.of(),
            devServerUrl
        );
    }

    public ViteManifest(Map<String, ViteChunk> chunks, String devServerUrl)
    {
        this.chunks = Map.copyOf(chunks);
        this.devServerUrl = devServerUrl.isBlank()
            ? null
            : devServerUrl.replaceAll("/+$", "");
    }

    public static Map<String, ViteChunk> read(InputStream inputStream)
    throws IOException
    {
        return new ObjectMapper().readValue(inputStream, MANIFEST_TYPE);
    }

    private static Map<String, ViteChunk> read(Resource manifest)
    {
        if(!manifest.exists()) throw new IllegalStateException
        (
            "Frontend build not found: " + MANIFEST_LOCATION
                + ". Build it with mvn generate-resources, or set "
                + "com.nephest.battlenet.sc2.frontend.dev-server-url"
        );
        try(InputStream inputStream = manifest.getInputStream())
        {
            return read(inputStream);
        }
        catch(IOException e)
        {
            throw new UncheckedIOException(e);
        }
    }

    public boolean isDevServer()
    {
        return devServerUrl != null;
    }

    public String getDevServerUrl()
    {
        return devServerUrl;
    }

    /**
     * @param name entry source path relative to the Vite root, e.g.
     * {@code index.ts}
     * @return resolved entry
     * @throws IllegalArgumentException if the manifest has no such entry
     */
    public ViteEntry getEntry(String name)
    {
        ViteChunk entry = getChunk(name);
        Set<String> css = new LinkedHashSet<>(entry.css());
        Set<String> preloads = new LinkedHashSet<>();
        Set<String> visited = new HashSet<>(Set.of(name));
        Deque<String> queue = new ArrayDeque<>(entry.imports());
        while(!queue.isEmpty())
        {
            String key = queue.poll();
            if(!visited.add(key)) continue;

            ViteChunk chunk = getChunk(key);
            preloads.add(chunk.file());
            css.addAll(chunk.css());
            queue.addAll(chunk.imports());
        }
        return new ViteEntry
        (
            entry.file(),
            List.copyOf(css),
            List.copyOf(preloads)
        );
    }

    private ViteChunk getChunk(String key)
    {
        ViteChunk chunk = chunks.get(key);
        if(chunk == null)
            throw new IllegalArgumentException
            (
                "Vite manifest has no chunk " + key
            );
        return chunk;
    }

}
