/** Attribute of the elements React islands render into (plan §7.1). */
export const ISLAND_ROOT_ATTRIBUTE = "data-react-root";

export interface IslandRoot {
  /** The attribute value: the island's name. */
  readonly name: string;
  readonly element: Element;
}

export function findIslandRoots(): IslandRoot[] {
  return Array.from(
    document.querySelectorAll(`[${ISLAND_ROOT_ATTRIBUTE}]`),
    (element) => ({
      name: element.getAttribute(ISLAND_ROOT_ATTRIBUTE) ?? "",
      element,
    }),
  );
}
