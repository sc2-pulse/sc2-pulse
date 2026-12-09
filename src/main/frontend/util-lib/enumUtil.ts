// Legacy `EnumUtil` of the public util bundle. Lookups by id and property
// keep the legacy loose equality (`"1"` finds code 1); core uses strict ports.

import {
  enumOfFullName,
  enumOfNamePrefix,
  getMemberCount,
} from "../core/domain/enumUtil";
import { browserLocalStorage } from "../core/settings/storage";

type EnumObject<V> = Readonly<Record<string, V>>;

function enumOfId<V extends object>(id: unknown, enumObj: EnumObject<V>): V {
  // Loose equality on purpose: legacy contract.
  const value = Object.values(enumObj).find(
    (v) => Reflect.get(v, "code") == id,
  );
  if (value === undefined) throw new Error("Invalid id");
  return value;
}

function enumOfName<V extends { readonly name: string }>(
  name: string,
  enumObj: EnumObject<V>,
  throwError = true,
): V | null {
  const lowerCaseName = name.toLowerCase();
  const value = Object.values(enumObj).find(
    (v) => v.name.toLowerCase() === lowerCaseName,
  );
  if (value !== undefined) return value;
  if (throwError) throw new Error("Invalid name");
  return null;
}

function enumOfStoredFullName<V extends { readonly fullName: string }, D>(
  itemName: string,
  enumObj: EnumObject<V>,
  defaultValue: D,
): V | D {
  const fullName = browserLocalStorage().getItem(itemName);
  if (fullName == null) return defaultValue;
  return enumOfFullName(fullName, enumObj);
}

function enumOfProperty<V extends object>(
  property: string,
  value: unknown,
  enumObj: EnumObject<V>,
): V {
  const found = Object.values(enumObj).find(
    // Loose equality on purpose: legacy contract.
    (v) => Reflect.get(v, property) == value,
  );
  if (found === undefined) throw new Error("Invalid " + property);
  return found;
}

export const EnumUtil = {
  enumOfId,
  enumOfName,
  enumOfFullName,
  enumOfStoredFullName,
  enumOfNamePrefix,
  enumOfProperty,
  getMemberCount,
};
