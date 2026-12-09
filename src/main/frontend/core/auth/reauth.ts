// Battle.net re-authorization, ported from legacy
// `Session.doRenewBlizzardRegistration`: remember where the user was, then
// send them through the OAuth2 login of their last registration. The server
// redirects back to the remembered path after login.

/** Cookie the server reads after login to redirect back. */
export const PRE_AUTH_PATH_COOKIE = "pre-auth-path";
/** Cookie with the OAuth2 registration id of the last login. */
export const OAUTH_REGISTRATION_COOKIE = "oauth-reg";
const PRE_AUTH_PATH_MAX_AGE_SECONDS = 300;

/**
 * @param pathInContext path without the context path, with search and hash,
 *   e.g. "/?type=ladder#ladder-top"
 */
export function preAuthPathCookie(
  pathInContext: string,
  contextPath: string,
): string {
  return (
    `${PRE_AUTH_PATH_COOKIE}=${encodeURI(pathInContext)}` +
    `;path=${contextPath}/` +
    `;max-age=${String(PRE_AUTH_PATH_MAX_AGE_SECONDS)}` +
    ";secure;SameSite=Lax"
  );
}

export function oauthAuthorizationUrl(
  contextPath: string,
  registrationId: string,
): string {
  return `${contextPath}/oauth2/authorization/${registrationId}`;
}
