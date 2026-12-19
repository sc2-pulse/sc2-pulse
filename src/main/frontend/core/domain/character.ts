// The character view's URLs (plan §11.1).

/** The character view's route prefix: `/character/{id}[/{tab}]`. */
export const CHARACTER_PATH = "/character";

/** The character view's path; the default tab has no segment. */
export function characterPath(characterId: number, tab?: string): string {
  const path = `${CHARACTER_PATH}/${String(characterId)}`;
  return tab === undefined ? path : `${path}/${tab}`;
}

/** The character view's link: the default tab, like server-built links. */
export function characterHref(
  contextPath: string,
  characterId: number,
): string {
  return contextPath + characterPath(characterId);
}
