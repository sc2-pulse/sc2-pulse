import { describe, expect, it } from "vitest";
import { chartDatasets, chartTable } from "./datasets";

const NEVER_RANDOM = () => {
  throw new Error("named colors only");
};

describe("chart datasets", () => {
  it("collects rows into datasets with sorted headers and gaps", () => {
    const table = chartTable(
      new Map([
        [1, new Map([["eu", 2]])],
        [
          2,
          new Map([
            ["us", 3],
            ["eu", 4],
          ]),
        ],
      ]),
      (a, b) => b.localeCompare(a),
    );
    expect(table).toEqual({
      headers: ["us", "eu"],
      rowHeaders: [1, 2],
      values: [
        [null, 3],
        [2, 4],
      ],
    });
  });

  it("styles bars like legacy and hides empty datasets", () => {
    const [us, eu] = chartDatasets(
      { headers: ["us", "eu"], rowHeaders: [1], values: [[5], [0]] },
      "bar",
      NEVER_RANDOM,
    );
    expect(us).toEqual({
      label: "us",
      data: [5],
      hidden: false,
      backgroundColor: "rgba(23, 162, 184, 0.7)",
      borderColor: "rgba(23, 162, 184, 1)",
      borderWidth: { top: 1, left: 0, right: 0, bottom: 0 },
    });
    expect(eu?.hidden).toBe(true);
  });

  it("styles lines like legacy", () => {
    const [line] = chartDatasets(
      { headers: ["global"], rowHeaders: ["a"], values: [[1]] },
      "line",
      NEVER_RANDOM,
    );
    expect(line).toMatchObject({
      borderColor: "#007bff",
      pointBackgroundColor: "#007bff",
      backgroundColor: "rgba(0, 0, 0, 0)",
      borderWidth: 2,
      pointRadius: 0.01,
    });
  });

  it("gives unnamed datasets distinct colors, then random ones", () => {
    const headers = Array.from({ length: 21 }, (_, i) => `x${String(i)}`);
    const datasets = chartDatasets(
      { headers, rowHeaders: [1], values: headers.map(() => [1]) },
      "line",
      () => 0,
    );
    expect(new Set(datasets.slice(0, 20).map((d) => d.borderColor)).size).toBe(
      20,
    );
    expect(datasets[20]?.borderColor).toBe("rgb(0,0,0)");
  });
});
