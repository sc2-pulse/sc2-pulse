/** Cookie value, undefined if there is no such cookie (legacy: ""). */
export function getCookie(
  name: string,
  cookies: string = document.cookie,
): string | undefined {
  const prefix = name + "=";
  return decodeURIComponent(cookies)
    .split(";")
    .map((cookie) => cookie.trimStart())
    .find((cookie) => cookie.startsWith(prefix))
    ?.substring(prefix.length);
}

export const CSRF_COOKIE = "XSRF-TOKEN";

export function getCsrfToken(): string | undefined {
  return getCookie(CSRF_COOKIE);
}
