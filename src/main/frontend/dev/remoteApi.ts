import { createReadStream } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin, ProxyOptions } from "vite";
import { parseRemoteApiUrl } from "./remoteApiUrl.ts";
import { shellHtml, type ShellTheme } from "./shell.ts";
import {
  contentType,
  resolveStaticFile,
  STATIC_PATH,
  STATIC_ROOT,
  WEBJARS_PATH,
} from "./staticFiles.ts";

const THEME_COOKIE = /(?:^|;\s*)theme=(light|dark)(?:;|$)/;

function apiProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on("proxyReq", (request) => {
        // Servers reject origins they don't allow, although the browser only
        // talks to the dev server.
        request.removeHeader("origin");
        // Cookies are shared between the ports of localhost: the session of a
        // local app must not get to the remote instance, nor the other way.
        request.removeHeader("cookie");
      });
      proxy.on("proxyRes", (response) => {
        delete response.headers["set-cookie"];
        // The app would ask to reload: its version is never the remote one.
        delete response.headers["x-application-version"];
      });
    },
  };
}

function shellTheme(request: IncomingMessage): ShellTheme {
  const theme = THEME_COOKIE.exec(request.headers.cookie ?? "")?.[1];
  return theme === "light" || theme === "dark" ? theme : "device";
}

async function sendStaticFile(
  pathname: string,
  response: ServerResponse,
): Promise<void> {
  const file = await resolveStaticFile(pathname, [STATIC_ROOT]);
  if (file === undefined) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "content-type": contentType(file),
    "cache-control": "no-cache",
  });
  createReadStream(file).pipe(response);
}

/**
 * Frontend-only dev mode, no local backend: the dev server serves the app
 * shell and the static files, and forwards API requests to `url`.
 */
export function remoteApi(url: string): Plugin {
  const target = parseRemoteApiUrl(url);
  return {
    name: "sc2pulse-remote-api",
    apply: "serve",
    config: () => ({ server: { proxy: { "^/api/": apiProxy(target) } } }),
    configureServer(server) {
      server.config.logger.info(
        `Frontend-only mode: the API data comes from ${target}`,
      );
      server.middlewares.use((request, response, next) => {
        const { pathname } = new URL(request.url ?? "/", "http://localhost");
        if (
          !pathname.startsWith(STATIC_PATH) &&
          !pathname.startsWith(WEBJARS_PATH)
        ) {
          next();
          return;
        }
        sendStaticFile(pathname, response).catch(next);
      });
      // After Vite's own middlewares: its fallback has rewritten page URLs.
      return () => {
        server.middlewares.use((request, response, next) => {
          if (request.url !== "/index.html") {
            next();
            return;
          }
          server
            .transformIndexHtml(
              request.url,
              shellHtml(shellTheme(request)),
              request.originalUrl,
            )
            .then((html) => {
              response
                .writeHead(200, { "content-type": contentType("index.html") })
                .end(html);
            })
            .catch(next);
        });
      };
    },
  };
}
