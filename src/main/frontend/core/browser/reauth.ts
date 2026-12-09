import {
  OAUTH_REGISTRATION_COOKIE,
  oauthAuthorizationUrl,
  preAuthPathCookie,
} from "../auth/reauth";
import { getCookie } from "./cookies";
import { getCurrentLocationInContext } from "./environment";

/**
 * Leaves the page for the Battle.net login; the server brings the user back
 * to the current location. The "please standby" dialog is the caller's.
 */
export function startReauthentication(contextPath: string): void {
  document.cookie = preAuthPathCookie(
    getCurrentLocationInContext(contextPath),
    contextPath,
  );
  // Legacy: an empty registration id without the cookie.
  location.href = oauthAuthorizationUrl(
    contextPath,
    getCookie(OAUTH_REGISTRATION_COOKIE) ?? "",
  );
}
