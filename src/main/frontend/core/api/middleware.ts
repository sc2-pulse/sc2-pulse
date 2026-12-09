import type { Middleware } from "openapi-fetch";
import { ApiVersionChangedError } from "./errors";

export const CSRF_HEADER = "X-XSRF-TOKEN";
export const APPLICATION_VERSION_HEADER = "X-Application-Version";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS", "TRACE"]);

/** Adds the CSRF token to state-changing requests. */
export function csrfMiddleware(
  getCsrfToken: () => string | undefined,
): Middleware {
  return {
    onRequest({ request }) {
      if (SAFE_METHODS.has(request.method)) return undefined;

      const token = getCsrfToken();
      if (token !== undefined) request.headers.set(CSRF_HEADER, token);
      return request;
    },
  };
}

/**
 * The server version of an uncached response of another application
 * version, undefined otherwise. Cached responses may legitimately be older.
 */
export function changedServerVersion(
  headers: Headers,
  applicationVersion: string | undefined,
): string | undefined {
  const serverVersion = headers.get(APPLICATION_VERSION_HEADER);
  const cacheControl = headers.get("Cache-Control");
  const uncached =
    !cacheControl || cacheControl.toLowerCase().includes("max-age=0");
  return uncached && serverVersion && serverVersion !== applicationVersion
    ? serverVersion
    : undefined;
}

/** Fails responses of a changed version, see {@link changedServerVersion}. */
export function versionCheckMiddleware(applicationVersion: string): Middleware {
  return {
    onResponse({ response }) {
      const serverVersion = changedServerVersion(
        response.headers,
        applicationVersion,
      );
      if (serverVersion !== undefined)
        throw new ApiVersionChangedError(serverVersion);
      return undefined;
    },
  };
}

/**
 * Operations of the same path with different parameter conditions are
 * documented as "/path?param&param=value" (backend
 * `parameterPathRouterOperationCustomizer`). Removes the marker from request
 * URLs. "param=value" conditions become query params unless set by the
 * caller; bare "param" conditions must be set by the caller.
 */
export function parameterPathMiddleware(): Middleware {
  return {
    onRequest({ request, schemaPath }) {
      const markerIx = schemaPath.indexOf("?");
      if (markerIx < 0) return undefined;

      const marker = schemaPath.substring(markerIx);
      const urlMarkerIx = request.url.indexOf(marker);
      if (urlMarkerIx < 0) return undefined;

      const url = new URL(
        request.url.substring(0, urlMarkerIx) +
          request.url.substring(urlMarkerIx + marker.length),
      );
      for (const condition of marker.substring(1).split("&")) {
        const [name = "", value] = condition.split("=", 2);
        if (value !== undefined && !url.searchParams.has(name))
          url.searchParams.append(name, value);
      }
      return new Request(url, request);
    },
  };
}
