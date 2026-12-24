/**
 * The input of `runtimeConfigSchema`. Neutral values: signed out, the server's
 * defaults where the app needs one.
 */
export const SHELL_CONFIG = {
  contextPath: "",
  applicationVersion: "dev",
  debug: true,
  authenticatedName: null,
  roles: [],
  sessionTimeoutSeconds: 1800,
  alternativeUpdateRegions: [],
  matchBatchSize: 10,
  // The other instance's last build is unknown here, 0 would load no patches.
  patchLastBuild: Number.MAX_SAFE_INTEGER,
  streamServices: ["TWITCH"],
  battleNetGlobalLoginEnabled: false,
  playerComplaintPolicyLink: null,
  followingMax: 75,
  characterReportInfo: null,
};

const LIGHT_CSS = "/webjars/bootstrap/css/bootstrap.min.css";
const DARK_CSS = "/static/bootstrap-dark.min.css";

export type ShellTheme = "light" | "dark" | "device";

function bootstrapLink(
  name: "light" | "dark",
  href: string,
  theme: ShellTheme,
): string {
  if (theme !== "device" && theme !== name) return "";
  const media =
    theme === "device" ? ` media="(prefers-color-scheme: ${name})"` : "";
  return `<link id="bootstrap-theme-${name}" rel="stylesheet" href="${href}"${media}/>`;
}

/**
 * The app shell without a backend: what the app needs of `app.html` and
 * `fragments/layout.html`, without ads, analytics and the footer.
 */
export function shellHtml(theme: ShellTheme): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <title>SC2 Pulse</title>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no"/>
    ${bootstrapLink("light", LIGHT_CSS, theme)}
    ${bootstrapLink("dark", DARK_CSS, theme)}
    <link id="bootstrap-theme-override" rel="stylesheet" href="/static/sc2.css"/>
    <link rel="stylesheet" href="/webjars/select2/css/select2.min.css"/>
    <link rel="stylesheet" href="/static/select2.css"/>
    <link rel="icon" type="image/svg+xml" href="/static/icon/misc/pulse.svg"/>
</head>
<body class="theme-${theme}">
    <div class="d-flex">
        <aside id="section-side-left" class="section-side" aria-label="Community">
            <div class="sponsor-desktop-side-container">
                <div id="dd-desktop-left" class="dd-block sponsor-desktop-side">
                    <div id="featured-streams-root"></div>
                </div>
            </div>
        </aside>
        <div id="section-center" class="container d-flex flex-column">
            <div id="app-root" class="container position-relative"></div>
            <div id="section-side-bottom" class="section-side"></div>
        </div>
        <aside id="section-side-right" class="section-side" aria-label="Sponsors"></aside>
    </div>
    <script type="application/json" id="sc2pulse-config">${JSON.stringify(SHELL_CONFIG)}</script>
    <script type="module" src="/index.ts"></script>
</body>
</html>
`;
}
