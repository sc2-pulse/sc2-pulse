import {
  parseRouteData,
  ROUTE_DATA_ELEMENT_ID,
  type RouteData,
} from "../queries/routeData";

/**
 * Reads the route data block rendered by the page shell and removes it: it
 * belongs to the first page only. Null if there is none or it's invalid.
 */
export function takeRouteData(): RouteData | null {
  const element = document.getElementById(ROUTE_DATA_ELEMENT_ID);
  if (element === null) return null;
  element.remove();
  return parseRouteData(element.textContent);
}
