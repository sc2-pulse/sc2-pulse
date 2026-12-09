import { afterEach, describe, expect, it, vi } from "vitest";
import { LOADING_STATUS } from "../../core/domain/enums";
import { createFormats, DATE_TIME_OPTIONS } from "../../core/domain/format";
import {
  getAllSettledLoadingStatus,
  throwFirstSettledError,
} from "../../core/domain/loading";
import {
  getHrefUrlSearchParams,
  urlencodeFormData,
} from "../../core/domain/urls";
import {
  changeFullRgbaAlpha,
  divideColor,
  randomRgbColorString,
} from "../../core/theme/colors";
import {
  currentIsoDateString,
  currentIsoDateTimeString,
  DAY_MILLIS,
  fixedClock,
} from "../../core/time/clock";
import { loadLegacyScripts } from "./loadLegacyScripts";

const legacy = loadLegacyScripts(
  ["enum.js", "EnumUtil.js", "Util.js"],
  ["Util", "LOADING_STATUS"],
  { DEBUG: false },
) as {
  Util: Record<string, unknown>;
  LOADING_STATUS: Record<keyof typeof LOADING_STATUS, unknown>;
};

function legacyUtil(method: string, ...args: unknown[]): unknown {
  const fn = legacy.Util[method];
  if (typeof fn !== "function") throw new Error("No legacy Util." + method);
  return Reflect.apply(fn, legacy.Util, args);
}

function legacyNumberFormat(name: string): Intl.NumberFormat {
  const format = legacy.Util[name];
  if (!(format instanceof Intl.NumberFormat))
    throw new Error("No legacy number format " + name);
  return format;
}

function legacyDateFormat(name: string): Intl.DateTimeFormat {
  const format = legacy.Util[name];
  if (!(format instanceof Intl.DateTimeFormat))
    throw new Error("No legacy date format " + name);
  return format;
}

describe("colors", () => {
  it.each([
    ["rgba(1,2,3,1)", 0.5],
    ["rgba(10, 20, 30, 1)", 0.3],
    ["rgb(1,2,3)", 0.5],
    ["#ffffff", 0.5],
  ])("changeFullRgbaAlpha(%j, %d)", (color, alpha) => {
    expect(changeFullRgbaAlpha(color, alpha)).toBe(
      legacyUtil("changeFullRgbaAlpha", color, alpha),
    );
  });

  it.each([
    ["rgb(100,200,50)", 2],
    ["rgba(100, 201, 51, 0.5)", 3],
    ["rgb(1,2,3)", 1.5],
  ])("divideColor(%j, %d)", (color, divisor) => {
    expect(divideColor(color, divisor)).toBe(
      legacyUtil("divideColor", color, divisor),
    );
  });

  it("random rgb color", () => {
    const values = [0, 0.5, 0.999];
    const random = vi.spyOn(Math, "random");
    for (const value of values) random.mockReturnValueOnce(value);
    const legacyColor = legacyUtil("getRandomRgbColorString");
    random.mockRestore();

    const queue = [...values];
    expect(randomRgbColorString(() => queue.shift() ?? 0)).toBe(legacyColor);
  });
});

describe("settled results", () => {
  const fulfilled: PromiseFulfilledResult<number> = {
    status: "fulfilled",
    value: 1,
  };
  const rejected = (reason: unknown): PromiseRejectedResult => ({
    status: "rejected",
    reason,
  });

  it.each([
    [[]],
    [[fulfilled]],
    [[fulfilled, rejected(new Error("x"))]],
    [[rejected(null)]],
  ])("loading status of %j", (results) => {
    for (const status of [undefined, LOADING_STATUS.IN_PROGRESS] as const) {
      const legacyStatus =
        status === undefined
          ? legacyUtil("getAllSettledLoadingStatus", results)
          : legacyUtil(
              "getAllSettledLoadingStatus",
              results,
              legacy.LOADING_STATUS.IN_PROGRESS,
            );
      expect(getAllSettledLoadingStatus(results, status)).toEqual(legacyStatus);
    }
  });

  it.each([
    [[fulfilled]],
    [[fulfilled, rejected(new Error("first")), rejected("second")]],
    [[rejected("text")]],
    [[rejected(null), rejected(undefined)]],
  ])("throwFirstSettledError(%j)", (results) => {
    const message = (fn: () => void) => {
      try {
        fn();
        return undefined;
      } catch (error) {
        return error instanceof Error ? error.message : "not an Error";
      }
    };
    expect(
      message(() => {
        throwFirstSettledError(results);
      }),
    ).toBe(message(() => legacyUtil("throwFirstSettledError", results)));
  });
});

describe("urls", () => {
  it.each([
    "/sc2/?type=ladder&season=55#ladder",
    "?a=1&a=2",
    "/no-params#hash?not=params",
    "/path",
    "#top",
  ])("getHrefUrlSearchParams(%j)", (href) => {
    const legacyParams = legacyUtil("getHrefUrlSearchParams", {
      getAttribute: () => href,
    }) as URLSearchParams;
    expect(getHrefUrlSearchParams(href).toString()).toBe(
      legacyParams.toString(),
    );
  });

  it("urlencodeFormData", () => {
    const formData = new FormData();
    formData.append("name", "a b&c");
    formData.append("name", "ü");
    formData.append("file", new Blob(["x"]), "x.txt");
    formData.append("empty", "");
    expect(urlencodeFormData(formData)).toBe(
      legacyUtil("urlencodeFormData", formData),
    );
  });
});

describe("time and formats", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(["2025-03-15T23:59:59.999Z", "2024-02-29T00:00:00Z"])(
    "current ISO strings at %s",
    (now) => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(Date.parse(now));
      const clock = fixedClock(Date.parse(now));
      expect(currentIsoDateString(clock)).toBe(
        legacyUtil("currentISODateString"),
      );
      expect(currentIsoDateTimeString(clock)).toBe(
        legacyUtil("currentISODateTimeString"),
      );
    },
  );

  it("formats like legacy in the browser locale", () => {
    const formats = createFormats({ locale: navigator.language });
    for (const value of [0, 1234.5, -9876.543, 0.005]) {
      expect(formats.number.format(value)).toBe(
        legacyNumberFormat("NUMBER_FORMAT").format(value),
      );
      expect(formats.numberDiff.format(value)).toBe(
        legacyNumberFormat("NUMBER_FORMAT_DIFF").format(value),
      );
      expect(formats.decimal.format(value)).toBe(
        legacyNumberFormat("DECIMAL_FORMAT").format(value),
      );
    }
    const date = new Date(2025, 2, 15, 13, 14, 15);
    expect(formats.monthDate.format(date)).toBe(
      legacyDateFormat("MONTH_DATE_FORMAT").format(date),
    );
    expect(formats.date.format(date)).toBe(
      legacyDateFormat("DATE_FORMAT").format(date),
    );
    expect(formats.dateTime.format(date)).toBe(
      legacyDateFormat("DATE_TIME_FORMAT").format(date),
    );
    expect(DATE_TIME_OPTIONS).toEqual(legacy.Util["DATE_TIME_OPTIONS"]);
    expect(DAY_MILLIS).toBe(legacy.Util["DAY_MILLIS"]);
  });
});
