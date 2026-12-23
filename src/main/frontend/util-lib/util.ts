// Legacy `Util` of the public util bundle: the same members, backed by the
// core ports. A few differ from legacy on purpose, e.g. `addStringTail` keeps
// a longer string instead of throwing.

import { STATUS_MESSAGES } from "../core/api/errorMessages";
import { CSRF_HEADER } from "../core/api/middleware";
import { CSRF_COOKIE, getCookie } from "../core/browser/cookies";
import {
  getCurrentPathInContext,
  getLanguage,
  getPreferredLanguages,
} from "../core/browser/environment";
import {
  formatDateTimes,
  getFormData,
  isMobile,
  scrollIntoViewById,
} from "../core/browser/legacyDom";
import * as collections from "../core/domain/collections";
import {
  createFormats,
  createLanguageNames,
  DATE_OPTIONS,
  DATE_TIME_OPTIONS,
} from "../core/domain/format";
import * as ladder from "../core/domain/ladder";
import {
  getAllSettledLoadingStatus,
  throwFirstSettledError,
} from "../core/domain/loading";
import * as numbers from "../core/domain/numbers";
import * as player from "../core/domain/player";
import * as strings from "../core/domain/strings";
import { getHrefUrlSearchParams, urlencodeFormData } from "../core/domain/urls";
import {
  changeFullRgbaAlpha,
  divideColor,
  randomRgbColorString,
} from "../core/theme/colors";
import {
  currentIsoDateString,
  currentIsoDateTimeString,
  DAY_MILLIS,
} from "../core/time/clock";
import * as isoDate from "../core/time/isoDate";

const HTML_ENTITY_MAP: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
  "/": "&#x2F;",
  "`": "&#x60;",
  "=": "&#x3D;",
};

const formats = createFormats({ locale: getLanguage() });

interface AttributeSource {
  getAttribute(name: string): string | null;
}

export const Util = {
  urlencodeFormData,
  getFormData,
  getFormParameters: (form?: HTMLFormElement | null) =>
    urlencodeFormData(getFormData(form)),
  mapToUrlSearchParams: collections.mapToUrlSearchParams,
  /** "" without the cookie. */
  getCookie: (name: string) => getCookie(name) ?? "",
  compareValueArrays: numbers.compareValueArrays,
  compareValues: numbers.compareValues,
  scrollIntoViewById,
  calculatePercentage: numbers.calculatePercentage,
  calculateProgress: numbers.calculateProgress,
  stDev: numbers.stDev,
  hasNonZeroValues: numbers.hasNonZeroValues,
  encodeSpace: strings.encodeSpace,
  kebabCaseToCamelCase: strings.kebabCaseToCamelCase,
  camelCaseToKebabCase: strings.camelCaseToKebabCase,
  snakeCaseToCamelCase: strings.snakeCaseToCamelCase,
  calculateRank: (
    searchResult: { readonly meta: { page: number; perPage: number } },
    index: number,
  ) => ladder.calculateRank(searchResult.meta, index),
  translateUnderscore: strings.translateUnderscore,
  addStringTail: strings.addStringTail,
  needToUnmaskName: player.needToUnmaskName,
  unmaskName: player.unmaskName,
  isUndefinedRank: player.isUndefinedRank,
  isFakeBattleTag: player.isFakeBattleTag,
  /** Legacy referenced an undefined map and always threw. */
  escapeHtml: (value: unknown) =>
    String(value).replace(/[&<>"'`=/]/g, (s) => HTML_ENTITY_MAP[s] ?? s),
  parseIsoDate: isoDate.parseIsoDate,
  parseIsoDateTime: isoDate.parseIsoDateTime,
  parseIsoDateOrDateTime: isoDate.parseIsoDateOrDateTime,
  currentISODateString: () => currentIsoDateString(),
  currentISODateTimeString: () => currentIsoDateTimeString(),
  forObjectValues: collections.forObjectValues,
  /** Outside the SC2 Pulse page there is no context path. */
  getCurrentPathInContext: () => getCurrentPathInContext(""),
  groupBy: collections.groupBy,
  groupByObject: collections.groupByObject,
  emptyClone: collections.emptyClone,
  addObjects: collections.addObjects,
  addObjectColumns: collections.addObjectColumns,
  mergeObjects: collections.mergeObjects,
  concatObject: collections.concatObject,
  toMap: collections.toMap,
  addAllCollections: collections.addAllCollections,
  // Math.random is fine here: the bundle never renders on a server.
  getRandomRgbColorString: () => randomRgbColorString(Math.random),
  getTeamFormatAndTeamTypeString: ladder.getTeamFormatAndTeamTypeString,
  isMobile,
  formatDateTimes: () => {
    formatDateTimes(formats.dateTime);
  },
  changeFullRgbaAlpha,
  divideColor,
  addCsrfHeader: (options: {
    headers?: Record<string, string>;
    readonly [option: string]: unknown;
  }) => {
    options.headers ??= {};
    options.headers[CSRF_HEADER] = getCookie(CSRF_COOKIE) ?? "";
    return options;
  },
  matchUpComparator: ladder.matchUpComparator,
  cloneObject: <T extends object>(src: T): T => ({ ...src }),
  addParams: collections.addParams,
  convertFakeName: player.convertFakeName,
  rectContains: numbers.rectContains,
  countryCodeToEmoji: strings.countryCodeToEmoji,
  getAllSettledLoadingStatus,
  throwFirstSettledError,
  getHrefUrlSearchParams: (element: AttributeSource) => {
    const href = element.getAttribute("href");
    // Legacy failed on `null.indexOf`.
    if (href === null) throw new TypeError("No href attribute");
    return getHrefUrlSearchParams(href);
  },
  deleteSearchParams: collections.deleteSearchParams,
  getPreferredLanguages,
  parseMatchUp: ladder.parseMatchUp,
  getLeagueRange: ladder.getLeagueRange,

  HTML_ENTITY_MAP,
  BARCODE_REGEX: player.BARCODE_REGEX,
  SECURE_URI_REGEX: /^(?!.*[%;/\\])(?!^(\.)\1*$).*$/,
  NUMBER_FORMAT: formats.number,
  NUMBER_FORMAT_DIFF: formats.numberDiff,
  DECIMAL_FORMAT: formats.decimal,
  MONTH_DATE_FORMAT: formats.monthDate,
  DATE_OPTIONS,
  DATE_FORMAT: formats.date,
  DATE_TIME_OPTIONS,
  DATE_TIME_FORMAT: formats.dateTime,
  DAY_MILLIS,
  ISO_DATE_STRING_LENGTH: isoDate.ISO_DATE_STRING_LENGTH,
  ERROR_MESSAGES: new Map(
    Array.from(STATUS_MESSAGES, ([status, message]) => [
      String(status),
      message,
    ]),
  ),
  LANGUAGE_NAMES: createLanguageNames([]),
};
