// Copyright (C) 2020-2026 Oleksandr Masniuk
// SPDX-License-Identifier: AGPL-3.0-or-later

package com.nephest.battlenet.sc2.config.contract;

import static com.atlassian.oai.validator.report.ValidationReport.Level.IGNORE;

import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.mockmvc.MockMvcRequest;
import com.atlassian.oai.validator.mockmvc.MockMvcResponse;
import com.atlassian.oai.validator.model.Request;
import com.atlassian.oai.validator.report.LevelResolver;
import com.atlassian.oai.validator.report.SimpleValidationReportFormat;
import com.atlassian.oai.validator.report.ValidationReport;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.stream.StreamSupport;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultMatcher;
import org.springframework.util.AntPathMatcher;

/**
 * Validates MockMvc responses against the committed internal OpenAPI
 * snapshot, the source of the frontend API types. Only responses of
 * documented operations and statuses are validated. Requests aren't, tests
 * send invalid requests on purpose.
 * <p>
 * Operations of the same path with different parameter conditions are
 * documented as {@code /path?param&param=value} (see
 * {@code SpringDocConfig#parameterPathRouterOperationCustomizer}). They are
 * resolved like Spring MVC does: the operation with the most matching
 * conditions wins.
 * </p>
 */
public class OpenApiResponseValidator
implements ResultMatcher
{

    public static final Path SPEC =
        Path.of("src/main/frontend/api/openapi.json");

    private static final AntPathMatcher PATH_MATCHER = new AntPathMatcher();

    private final OpenApiInteractionValidator validator;
    private final List<ParameterPath> parameterPaths;

    public OpenApiResponseValidator(String spec)
    {
        JsonNode tree = readTree(spec);
        rewriteNullableRefs(tree);
        this.validator = OpenApiInteractionValidator
            .createForInlineApiSpecification(tree.toString())
            .withLevelResolver
            (
                LevelResolver.create()
                    .withLevel("validation.request", IGNORE)
                    .withLevel("validation.response.status.unknown", IGNORE)
                    .build()
            )
            .build();
        this.parameterPaths = parseParameterPaths(tree);
    }

    private static JsonNode readTree(String spec)
    {
        try
        {
            return new ObjectMapper().readTree(spec);
        }
        catch (IOException e)
        {
            throw new UncheckedIOException(e);
        }
    }

    /*
        OpenAPI 3.0 can't make a $ref nullable. springdoc wraps it as
        {"allOf": [{"$ref": ...}], "nullable": true}, which openapi-typescript
        reads as "T | null", but the validator ignores "nullable" without a
        "type". Rewrite it to the equivalent JSON schema for validation only.
     */
    private static void rewriteNullableRefs(JsonNode node)
    {
        if(node instanceof ObjectNode object
            && object.path("nullable").asBoolean(false)
            && !object.has("type")
            && object.path("allOf").size() == 1
            && object.path("allOf").get(0).has("$ref"))
        {
            JsonNode ref = object.remove("allOf").get(0);
            object.remove("nullable");
            ArrayNode anyOf = object.putArray("anyOf");
            anyOf.add(ref);
            anyOf.addObject().put("type", "null");
        }
        node.forEach(OpenApiResponseValidator::rewriteNullableRefs);
    }

    public static OpenApiResponseValidator fromSnapshot()
    {
        try
        {
            return new OpenApiResponseValidator
            (
                Files.readString(SPEC, StandardCharsets.UTF_8)
            );
        }
        catch (IOException e)
        {
            throw new UncheckedIOException(e);
        }
    }

    private static List<ParameterPath> parseParameterPaths(JsonNode spec)
    {
        Iterable<String> pathKeys = spec.path("paths")::fieldNames;
        return StreamSupport.stream(pathKeys.spliterator(), false)
            .filter(path->path.contains("?"))
            .map(ParameterPath::parse)
            .sorted
            (
                Comparator.comparingInt
                (
                    (ParameterPath path)->path.conditions().size()
                ).reversed()
            )
            .toList();
    }

    @Override
    public void match(MvcResult result)
    {
        // Responses of filters (e.g. redirects, 410) aren't API responses.
        if(result.getHandler() == null) return;
        // The body of async (e.g. streaming) responses comes with asyncDispatch.
        if(result.getRequest().isAsyncStarted()) return;

        MockHttpServletRequest servletRequest = result.getRequest();
        // null with an explicit servlet path, the validator needs it
        if(servletRequest.getPathInfo() == null) servletRequest.setPathInfo
        (
            servletRequest.getRequestURI()
                .substring(servletRequest.getContextPath().length())
        );

        Request request = MockMvcRequest.of(servletRequest);
        ValidationReport report = validator.validateResponse
        (
            resolvePath(request),
            request.getMethod(),
            MockMvcResponse.of(result.getResponse())
        );
        if(report.hasErrors()) throw new AssertionError
        (
            "Response of " + request.getMethod() + " "
                + result.getRequest().getRequestURI()
                + " doesn't match " + SPEC + "\n"
                + SimpleValidationReportFormat.getInstance().apply(report)
        );
    }

    private String resolvePath(Request request)
    {
        String path = request.getPath();
        return parameterPaths.stream()
            .filter(parameterPath->parameterPath.matches(path, request))
            .findFirst()
            .map(parameterPath->path + "?" + parameterPath.query())
            .orElse(path);
    }

    private record ParameterPath
    (
        String path,
        String query,
        List<String> conditions
    )
    {

        public static ParameterPath parse(String key)
        {
            int queryIx = key.indexOf('?');
            String query = key.substring(queryIx + 1);
            return new ParameterPath
            (
                key.substring(0, queryIx),
                query,
                Arrays.asList(query.split("&"))
            );
        }

        public boolean matches(String requestPath, Request request)
        {
            return PATH_MATCHER.match(path, requestPath)
                && conditions.stream()
                    .allMatch(condition->conditionMatches(condition, request));
        }

        private static boolean conditionMatches
        (
            String condition,
            Request request
        )
        {
            if(condition.startsWith("!")) return request
                .getQueryParameterValues(condition.substring(1))
                .isEmpty();

            int valueIx = condition.indexOf('=');
            if(valueIx < 0)
                return !request.getQueryParameterValues(condition).isEmpty();

            return request
                .getQueryParameterValues(condition.substring(0, valueIx))
                .contains(condition.substring(valueIx + 1));
        }

    }

}
