// Typed setting definitions. Keys and serialization must stay identical to
// legacy, users' saved settings must survive the migration (plan §4.2).

/** Legacy `Session.multiValueInputSeparator`. */
export const MULTI_VALUE_SEPARATOR = "\t";

export interface SettingCodec<T> {
  /** undefined if the stored value is invalid; the default is used then. */
  parse(raw: string): T | undefined;
  serialize(value: T): string;
}

export interface Setting<T> {
  readonly key: string;
  readonly codec: SettingCodec<T>;
  readonly defaultValue: T;
}

export function defineSetting<T>(
  key: string,
  codec: SettingCodec<T>,
  defaultValue: T,
): Setting<T> {
  return Object.freeze({ key, codec, defaultValue });
}

/** Legacy checks `=== "true"`, any other value is false. */
export const BOOLEAN_CODEC: SettingCodec<boolean> = Object.freeze({
  parse: (raw: string) => raw === "true",
  serialize: (value: boolean) => String(value),
});

export const STRING_CODEC: SettingCodec<string> = Object.freeze({
  parse: (raw: string) => raw,
  serialize: (value: string) => value,
});

/** `parseInt` semantics like legacy ("12px" is 12). */
export const INTEGER_CODEC: SettingCodec<number> = Object.freeze({
  parse: (raw: string) => {
    const value = Number.parseInt(raw, 10);
    return Number.isNaN(value) ? undefined : value;
  },
  serialize: (value: number) => String(value),
});

/** Multi-select values, tab separated (legacy `.serializable[multiple]`). */
export const MULTI_VALUE_CODEC: SettingCodec<readonly string[]> = Object.freeze(
  {
    parse: (raw: string) =>
      raw === "" ? [] : raw.split(MULTI_VALUE_SEPARATOR),
    serialize: (value: readonly string[]) => value.join(MULTI_VALUE_SEPARATOR),
  },
);

/** One of the values of a select; other stored values fall back to the default. */
export function choiceCodec<const T extends string>(
  values: readonly T[],
): SettingCodec<T> {
  return Object.freeze({
    parse: (raw: string) => values.find((value) => value === raw),
    serialize: (value: T) => value,
  });
}
