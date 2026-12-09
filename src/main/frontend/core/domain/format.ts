// Number/date formats ported from legacy Util.js constants. Legacy built them
// at load time from `navigator.language`; here the locale and time zone are
// parameters (SSR-safe, plan §6.10). core/browser supplies the browser values.

export const DATE_OPTIONS: Readonly<Intl.DateTimeFormatOptions> = Object.freeze(
  { day: "2-digit", month: "2-digit", year: "numeric" },
);

export const DATE_TIME_OPTIONS: Readonly<Intl.DateTimeFormatOptions> =
  Object.freeze({
    ...DATE_OPTIONS,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

export interface Formats {
  readonly number: Intl.NumberFormat;
  /** Signed: "+5", "-5", "0". */
  readonly numberDiff: Intl.NumberFormat;
  /** Always 2 fraction digits. */
  readonly decimal: Intl.NumberFormat;
  readonly monthDate: Intl.DateTimeFormat;
  readonly date: Intl.DateTimeFormat;
  readonly dateTime: Intl.DateTimeFormat;
}

export interface FormatOptions {
  /** BCP 47 locale(s); legacy used `navigator.language`. */
  readonly locale: string | readonly string[];
  /** IANA zone; the browser zone in CSR. */
  readonly timeZone?: string;
}

export function createFormats({ locale, timeZone }: FormatOptions): Formats {
  const locales = typeof locale === "string" ? locale : [...locale];
  const zone = timeZone === undefined ? {} : { timeZone };
  return Object.freeze({
    number: new Intl.NumberFormat(locales),
    numberDiff: new Intl.NumberFormat(locales, { signDisplay: "exceptZero" }),
    decimal: new Intl.NumberFormat(locales, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
    monthDate: new Intl.DateTimeFormat(locales, {
      month: "2-digit",
      year: "numeric",
      ...zone,
    }),
    date: new Intl.DateTimeFormat(locales, { ...DATE_OPTIONS, ...zone }),
    dateTime: new Intl.DateTimeFormat(locales, {
      ...DATE_TIME_OPTIONS,
      ...zone,
    }),
  });
}

/**
 * Language names in the display locale(s), e.g. "en" -> "English". Legacy
 * used the runtime default locale.
 */
export function createLanguageNames(
  locale: string | readonly string[],
): Intl.DisplayNames {
  return new Intl.DisplayNames(
    typeof locale === "string" ? locale : [...locale],
    { type: "language" },
  );
}
