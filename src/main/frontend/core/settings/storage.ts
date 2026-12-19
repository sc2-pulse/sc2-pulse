// The only module that touches Web Storage (plan §6.1). Everything else gets
// a KeyValueStorage, so tests and a later SSR store can swap it.

/** The Web Storage subset used by settings. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function browserLocalStorage(): KeyValueStorage {
  return localStorage;
}

export function browserSessionStorage(): KeyValueStorage {
  return sessionStorage;
}

export class MemoryStorage implements KeyValueStorage {
  readonly #items: Map<string, string>;

  constructor(items: Readonly<Record<string, string>> = {}) {
    this.#items = new Map(Object.entries(items));
  }

  getItem(key: string): string | null {
    return this.#items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.#items.set(key, value);
  }

  removeItem(key: string): void {
    this.#items.delete(key);
  }

  entries(): Record<string, string> {
    return Object.fromEntries(this.#items);
  }
}
