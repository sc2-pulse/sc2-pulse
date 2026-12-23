/** Cookie value, undefined if there is no such cookie (legacy: ""). */
export function getCookie(
  name: string,
  cookies: string = document.cookie,
): string | undefined {
  const prefix = name + "=";
  return cookies
    .split(";")
    .map((cookie) => decodeCookie(cookie.trimStart()))
    .find((cookie) => cookie.startsWith(prefix))
    ?.substring(prefix.length);
}

// A malformed cookie stays as it is: it must not break reading the others.
function decodeCookie(cookie: string): string {
  try {
    return decodeURIComponent(cookie);
  } catch {
    return cookie;
  }
}

export const CSRF_COOKIE = "XSRF-TOKEN";

export function getCsrfToken(): string | undefined {
  return getCookie(CSRF_COOKIE);
}
