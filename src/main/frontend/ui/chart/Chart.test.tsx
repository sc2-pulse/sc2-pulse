import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { ChartTable } from "../../core/charts/datasets";
import { CHART_BEGIN_AT_ZERO } from "../../core/settings/keys";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { SettingsProvider } from "../settings";
import { TabPanes } from "../Tabs";
import { Chart } from "./Chart";
import type { ChartSpec } from "./chartConfig";

const { charts, FakeChart } = vi.hoisted(() => {
  const charts: {
    data: { datasets: { data: unknown[] }[] };
    updates: number;
    destroyed: boolean;
  }[] = [];
  class FakeChart {
    data;
    options;
    updates = 0;
    destroyed = false;
    constructor(
      _: HTMLCanvasElement,
      config: { data: { datasets: { data: unknown[] }[] }; options: object },
    ) {
      this.data = config.data;
      this.options = config.options;
      charts.push(this);
    }
    setActiveElements() {
      return undefined;
    }
    update() {
      this.updates++;
    }
    destroy() {
      this.destroyed = true;
    }
  }
  return { charts, FakeChart };
});

vi.mock("./loadChartJs", () => ({
  loadChartJs: () => Promise.resolve(FakeChart),
  preloadChartJs: () => undefined,
}));

const SPEC: ChartSpec = {
  kind: "line",
  stacked: false,
  xType: "category",
  zoom: null,
  xTitle: "x",
  yTitle: "y",
};

// Elements of the active tab have a size, those of hidden ones don't.
class TabResizeObserver {
  static readonly instances = new Set<TabResizeObserver>();
  readonly #onResize: ResizeObserverCallback;
  #target: Element | null = null;
  constructor(onResize: ResizeObserverCallback) {
    this.#onResize = onResize;
    TabResizeObserver.instances.add(this);
  }
  observe(target: Element) {
    this.#target = target;
    this.notify();
  }
  unobserve() {
    this.#target = null;
  }
  disconnect() {
    this.#target = null;
    TabResizeObserver.instances.delete(this);
  }
  notify() {
    if (this.#target === null) return;
    const shown = this.#target.closest(".tab-pane.active") !== null;
    const entry: ResizeObserverEntry = {
      target: this.#target,
      contentRect: shown ? new DOMRect(0, 0, 100, 50) : new DOMRect(),
      borderBoxSize: [],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    };
    this.#onResize([entry], this);
  }
}

beforeEach(() => {
  charts.length = 0;
  vi.stubGlobal("ResizeObserver", TabResizeObserver);
  return () => {
    vi.unstubAllGlobals();
  };
});

const table = (value: number): ChartTable<string> => ({
  headers: ["terran"],
  rowHeaders: ["1"],
  values: [[value]],
});

function renderTabs() {
  const store = new SettingsStore(new MemoryStorage());
  let shown = { activeId: "other", data: table(1) };
  const tabs = () => (
    <SettingsProvider store={store}>
      <TabPanes
        activeId={shown.activeId}
        panes={[
          { id: "other", content: null },
          {
            id: "tab",
            content: <Chart id="chart" spec={SPEC} table={shown.data} />,
          },
        ]}
      />
    </SettingsProvider>
  );
  const { rerender, unmount } = render(tabs());
  return {
    store,
    unmount,
    show: async (change: Partial<typeof shown>) => {
      shown = { ...shown, ...change };
      act(() => {
        rerender(tabs());
      });
      // Browsers notify after the layout.
      await act(async () => {
        for (const observer of TabResizeObserver.instances) observer.notify();
        await Promise.resolve();
      });
    },
  };
}

const drawnValues = () => charts.map(({ data }) => data.datasets[0]?.data);

it("keeps the chart of a hidden tab and updates it once it's shown again", async () => {
  const { store, show, unmount } = renderTabs();
  await show({ activeId: "tab" });
  await waitFor(() => {
    expect(charts).toHaveLength(1);
  });
  const updates = () => charts[0]?.updates;
  const created = updates();

  await show({ activeId: "other" });
  await show({ activeId: "tab" });
  expect(updates()).toBe(created);

  await show({ activeId: "other" });
  await show({ data: table(2) });
  await show({ data: table(3) });
  act(() => {
    store.set(CHART_BEGIN_AT_ZERO, !store.get(CHART_BEGIN_AT_ZERO));
  });
  expect(updates()).toBe(created);
  expect(drawnValues()).toEqual([[1]]);

  await show({ activeId: "tab" });
  expect(drawnValues()).toEqual([[3]]);
  expect(charts[0]?.destroyed).toBe(false);

  unmount();
  expect(charts.map(({ destroyed }) => destroyed)).toEqual([true]);
});
