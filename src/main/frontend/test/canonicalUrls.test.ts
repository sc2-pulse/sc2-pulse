import { describe, expect, it } from "vitest";
import { SERVER_CONSTANTS } from "../core/config/serverConstants";
import sharedCases from "./fixtures/canonical-urls.json";
import {
  CANONICAL_ROUTE_RULES,
  normalizedSearch,
  type CanonicalRoute,
} from "../app/canonicalSearch";

function isCanonicalRoute(route: string): route is CanonicalRoute {
  return Object.hasOwn(CANONICAL_ROUTE_RULES, route);
}

// The server runs the same cases (AppRouteTest): both sides write one form.
describe("canonical URLs (shared cases)", () => {
  it.each(sharedCases.cases)(
    "$route: $query",
    ({ route, query, canonical, ...rest }) => {
      if (!isCanonicalRoute(route)) throw new Error(`Unknown route ${route}`);
      const search = new URLSearchParams(query);
      const rules = CANONICAL_ROUTE_RULES[route];

      if (canonical === null) {
        expect(() => rules.canonical(search)).toThrow();
      } else {
        expect(rules.canonical(search).toString()).toBe(canonical);
      }
      const normalized =
        "normalized" in rest ? rest.normalized : (canonical ?? query);
      expect(normalizedSearch(route, search).toString()).toBe(normalized);
    },
  );
});

describe("canonical route parameters", () => {
  // The server's lists (Java AppRoute) decide which parameters a route
  // normalizes; a parameter added to a schema only must fail here.
  it.each(Object.keys(CANONICAL_ROUTE_RULES).filter(isCanonicalRoute))(
    "%s: the schema's parameters are the server's",
    (route) => {
      expect([...CANONICAL_ROUTE_RULES[route].params].sort()).toEqual(
        [...SERVER_CONSTANTS.appRouteParameters[route]].sort(),
      );
    },
  );

  it("covers every server route", () => {
    expect(Object.keys(CANONICAL_ROUTE_RULES).sort()).toEqual(
      Object.keys(SERVER_CONSTANTS.appRouteParameters).sort(),
    );
  });
});
