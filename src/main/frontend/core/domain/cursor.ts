// Port of legacy static/script/Cursor.js.

import { NAVIGATION_DIRECTION } from "./enums";
import type { NavigationDirection } from "./enums";

/** Cursor tokens keyed by {@link NavigationDirection.relativePosition}. */
export type CursorNavigation = Partial<
  Record<NavigationDirection["relativePosition"], string | null>
>;

export type ParsedCursors = Partial<
  Record<NavigationDirection["fullName"], Cursor>
>;

interface AttributeSource {
  getAttribute(name: string): string | null;
}

export class Cursor {
  readonly #token: string;
  readonly #direction: NavigationDirection;

  constructor(token: string, direction: NavigationDirection) {
    this.#token = token;
    this.#direction = direction;
  }

  static fromUrlSearchParams(params: URLSearchParams): Cursor | null {
    return Cursor.#fromSource((position) => params.get(position));
  }

  static fromElementAttributes(
    element: AttributeSource,
    prefix = "",
  ): Cursor | null {
    return Cursor.#fromSource((position) =>
      element.getAttribute(prefix + position),
    );
  }

  static parseNavigation(navigation: CursorNavigation): ParsedCursors {
    const cursors: ParsedCursors = {};
    for (const direction of Object.values(NAVIGATION_DIRECTION)) {
      const token = navigation[direction.relativePosition];
      if (token == null) continue;

      cursors[direction.fullName] = new Cursor(token, direction);
    }
    return cursors;
  }

  static #fromSource(
    getToken: (relativePosition: string) => string | null,
  ): Cursor | null {
    for (const direction of Object.values(NAVIGATION_DIRECTION)) {
      const token = getToken(direction.relativePosition);
      if (token != null) return new Cursor(token, direction);
    }
    return null;
  }

  get token(): string {
    return this.#token;
  }

  get direction(): NavigationDirection {
    return this.#direction;
  }
}
