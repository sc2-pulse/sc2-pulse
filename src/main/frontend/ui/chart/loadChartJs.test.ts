import { expect, it, vi } from "vitest";
import { loadChartJs, preloadChartJs } from "./loadChartJs";

const { library, CHART } = vi.hoisted(() => ({
  library: { failures: 1 },
  CHART: { register: () => undefined },
}));

vi.mock("./chartJs", () => ({
  get Chart() {
    if (library.failures-- > 0) throw new Error("network");
    return CHART;
  },
}));

it("loads again after a failure", async () => {
  preloadChartJs();
  await expect(loadChartJs()).rejects.toThrow("network");

  await expect(loadChartJs()).resolves.toBe(CHART);
});
