import type { Chart } from "chart.js";
import { describe, expect, it } from "vitest";
import { DAY_MILLIS } from "../../core/time/clock";
import { mmrAnnotations, type TimeMark } from "./mmrAnnotations";

const DAYS = 100;

/** An unzoomed chart, about 10px a day. */
const CHART = {
  width: 1064,
  data: { labels: [0, DAYS * DAY_MILLIS] },
  getZoomedScaleBounds: () => ({}),
} as unknown as Chart;

function mark(name: string, day: number): TimeMark {
  return { name, x: day * DAY_MILLIS };
}

function annotations(
  marks: Partial<Record<"seasons" | "patches", readonly TimeMark[]>>,
) {
  return Object.values(
    mmrAnnotations(CHART, {
      tierThresholds: false,
      seasons: [],
      patches: [],
      leaguePoints: [],
      yReversed: false,
      ...marks,
    }),
  );
}

const OLD = mark("61", 10);
const FOLDED = mark("62", 49);
const NEW = mark("63", 50);

describe.each([
  ["newest first", [NEW, FOLDED, OLD]],
  ["oldest first", [OLD, FOLDED, NEW]],
])("mmrAnnotations, %s", (_, marks) => {
  it("shows seasons, folds only overlapping ones", () => {
    const shown = annotations({ seasons: marks }).filter(
      ({ display }) => display === true,
    );

    expect(shown).toEqual([
      expect.objectContaining({ xMin: OLD.x, xMax: OLD.x }),
      expect.objectContaining({ xMin: NEW.x, xMax: NEW.x }),
    ]);
  });

  it("labels patches, folds only overlapping labels", () => {
    const labels = annotations({ patches: marks }).map((annotation) =>
      "label" in annotation ? annotation.label : undefined,
    );

    expect(labels).toEqual([
      expect.objectContaining({ content: OLD.name, display: true }),
      expect.objectContaining({ content: FOLDED.name, display: false }),
      expect.objectContaining({ content: NEW.name, display: true }),
    ]);
  });
});
