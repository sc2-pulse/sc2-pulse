// Port of legacy static/script/EnumUtil.js. Lookups ignore case like the
// legacy versions. "of" functions throw on a miss, "find" functions return
// undefined. The localStorage-backed lookup belongs to core/settings.

import { TEAM_TYPE } from "./enums";
import type { TeamFormat, TeamType } from "./enums";

type EnumObject<V> = Readonly<Record<string, V>>;

interface Coded {
  readonly code: number;
}
interface Named {
  readonly name: string;
}
interface FullNamed {
  readonly fullName: string;
}

export function enumOfId<V extends Coded>(
  code: number,
  enumObj: EnumObject<V>,
): V {
  const value = Object.values(enumObj).find((v) => v.code === code);
  if (value === undefined) throw new Error("Invalid id");
  return value;
}

export function findEnumOfName<V extends Named>(
  name: string,
  enumObj: EnumObject<V>,
): V | undefined {
  const lowerCaseName = name.toLowerCase();
  return Object.values(enumObj).find(
    (v) => v.name.toLowerCase() === lowerCaseName,
  );
}

export function enumOfName<V extends Named>(
  name: string,
  enumObj: EnumObject<V>,
): V {
  const value = findEnumOfName(name, enumObj);
  if (value === undefined) throw new Error("Invalid name");
  return value;
}

export function findEnumOfFullName<V extends FullNamed>(
  fullName: string,
  enumObj: EnumObject<V>,
): V | undefined {
  const lowerCaseFullName = fullName.toLowerCase();
  return Object.values(enumObj).find(
    (v) => v.fullName.toLowerCase() === lowerCaseFullName,
  );
}

export function enumOfFullName<V extends FullNamed>(
  fullName: string,
  enumObj: EnumObject<V>,
): V {
  const value = findEnumOfFullName(fullName, enumObj);
  if (value === undefined) throw new Error("Invalid full name");
  return value;
}

export function enumOfNamePrefix<V extends Named>(
  prefix: string,
  enumObj: EnumObject<V>,
): V {
  const lowerCasePrefix = prefix.toLowerCase();
  const value = Object.values(enumObj).find((v) =>
    v.name.toLowerCase().startsWith(lowerCasePrefix),
  );
  if (value === undefined) throw new Error("Invalid name");
  return value;
}

export function enumOfProperty<V, K extends keyof V>(
  property: K,
  propertyValue: V[K],
  enumObj: EnumObject<V>,
): V {
  const value = Object.values(enumObj).find(
    (v) => v[property] === propertyValue,
  );
  if (value === undefined) throw new Error("Invalid " + String(property));
  return value;
}

/** Random teams are queued solo, so they always have one member. */
export function getMemberCount(
  teamFormat: TeamFormat,
  teamType: TeamType,
): number {
  if (teamType === TEAM_TYPE.RANDOM) return 1;
  return teamFormat.memberCount;
}
