/**
 * The root URL of the instance with the API, without the trailing slash. It
 * includes the servlet context path, e.g. `https://example.com/sc2`.
 */
export function parseRemoteApiUrl(value: string): string {
  const url = URL.canParse(value) ? new URL(value) : undefined;
  if (
    url === undefined ||
    !["http:", "https:"].includes(url.protocol) ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== ""
  )
    throw new Error(
      `Invalid remote API URL: "${value}". Use the root URL of an instance, ` +
        "e.g. https://example.com/sc2",
    );
  const root = url.href.replace(/\/+$/, "");
  if (root.endsWith("/api"))
    throw new Error(`Remove /api from the remote API URL: "${value}"`);
  return root;
}
