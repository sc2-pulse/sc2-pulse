// Typed settings store backed by a KeyValueStorage. Reads go to the storage
// every time, so writes of legacy code and other tabs are never stale (legacy
// `CachedLocalStorage` needed a TTL for that); parsed values are memoized per
// raw string, so unchanged settings keep their identity (useSyncExternalStore).

import type { Setting } from "./setting";
import type { KeyValueStorage } from "./storage";

/**
 * Dispatched on `window` by legacy writers of shared keys (plan §7.4). The
 * detail may carry the key; listeners re-read everything otherwise.
 */
export const SETTINGS_CHANGE_EVENT = "sc2pulse:settingschange";

interface ParsedValue {
  readonly raw: string | null;
  readonly value: unknown;
}

export type SettingsListener = (key: string | undefined) => void;

export interface SettingsStoreOptions {
  /** Called after each write of this store, with the written key. */
  onWrite?: (key: string) => void;
}

export class SettingsStore {
  readonly #storage: KeyValueStorage;
  readonly #onWrite: ((key: string) => void) | undefined;
  readonly #parsed = new Map<string, ParsedValue>();
  readonly #listeners = new Set<SettingsListener>();

  constructor(storage: KeyValueStorage, options: SettingsStoreOptions = {}) {
    this.#storage = storage;
    this.#onWrite = options.onWrite;
  }

  get<T>(setting: Setting<T>): T {
    const raw = this.#storage.getItem(setting.key);
    const cached = this.#parsed.get(setting.key);
    // The cache is keyed by setting key; definitions are module constants.
    if (cached?.raw === raw) return cached.value as T;

    const parsed = raw === null ? undefined : setting.codec.parse(raw);
    const value = parsed === undefined ? setting.defaultValue : parsed;
    this.#parsed.set(setting.key, { raw, value });
    return value;
  }

  set<T>(setting: Setting<T>, value: T): void {
    this.#storage.setItem(setting.key, setting.codec.serialize(value));
    this.#written(setting.key);
  }

  remove(setting: Setting<unknown>): void {
    this.#storage.removeItem(setting.key);
    this.#written(setting.key);
  }

  /** The listener gets the changed key, undefined if unknown. */
  subscribe(listener: SettingsListener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** A write this store didn't make: another tab or legacy code. */
  notifyExternalChange(key?: string): void {
    this.#notify(key);
  }

  #written(key: string): void {
    this.#notify(key);
    this.#onWrite?.(key);
  }

  #notify(key: string | undefined): void {
    for (const listener of this.#listeners) listener(key);
  }
}
