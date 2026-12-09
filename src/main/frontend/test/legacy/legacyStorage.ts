import { MemoryStorage } from "../../core/settings/storage";

/** Web Storage semantics for legacy code, which also stores numbers. */
export class LegacyStorage extends MemoryStorage {
  override setItem(key: string, value: unknown): void {
    super.setItem(key, String(value));
  }
}
