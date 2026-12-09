import { describe, expect, it } from "vitest";
import { createFormats, createLanguageNames } from "./format";

describe("createFormats", () => {
  const instant = new Date("2025-03-31T22:30:00Z");

  it("formats dates in the given time zone", () => {
    const utc = createFormats({ locale: "en-GB", timeZone: "UTC" });
    const tokyo = createFormats({ locale: "en-GB", timeZone: "Asia/Tokyo" });

    expect(utc.date.format(instant)).toBe("31/03/2025");
    expect(tokyo.date.format(instant)).toBe("01/04/2025");
    expect(utc.monthDate.format(instant)).toBe("03/2025");
    expect(tokyo.monthDate.format(instant)).toBe("04/2025");
    expect(tokyo.dateTime.format(instant)).toBe("01/04/2025, 07:30:00");
  });

  it("formats numbers in the given locale", () => {
    const formats = createFormats({ locale: ["de-DE", "en-US"] });
    expect(formats.number.format(1234.5)).toBe("1.234,5");
    expect(formats.numberDiff.format(5)).toBe("+5");
    expect(formats.numberDiff.format(0)).toBe("0");
    expect(formats.decimal.format(1)).toBe("1,00");
  });

  it("names languages in the given locale", () => {
    expect(createLanguageNames("en").of("de")).toBe("German");
  });
});
