import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntervalExecutor } from "./intervalExecutor";

describe("IntervalExecutor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("replaces the interval when scheduled twice; legacy leaked the first", () => {
    const task = vi.fn();
    const executor = new IntervalExecutor(task, () => true, 1000, 3);
    executor.schedule();
    executor.schedule();

    vi.advanceTimersByTime(1000);
    expect(task).toHaveBeenCalledTimes(1);

    executor.stop();
    vi.advanceTimersByTime(5000);
    expect(task).toHaveBeenCalledTimes(1);
    expect(executor.isScheduled).toBe(false);
  });
});
