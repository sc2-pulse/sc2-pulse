import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntervalExecutor } from "./intervalExecutor";

type Step = "execute" | "stop" | "executeAndReschedule" | "tick";

describe("IntervalExecutor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // The condition fails on the listed run numbers; the log has every task run
  // and the fail count after each step.
  it.each<[string, Step[], number[], string[]]>([
    [
      "runs every interval",
      ["executeAndReschedule", "tick", "tick"],
      [],
      ["task", "executeAndReschedule:0", "task", "tick:0", "task", "tick:0"],
    ],
    [
      "stops after max fails",
      ["executeAndReschedule", "tick", "tick", "tick", "tick", "tick"],
      [1, 2, 3],
      [
        "task",
        "executeAndReschedule:0",
        "tick:1",
        "tick:2",
        "tick:0",
        "tick:0",
        "tick:0",
      ],
    ],
    [
      "doesn't stop an unscheduled executor",
      ["execute", "execute", "execute", "execute", "tick"],
      [0, 1, 2, 3],
      ["execute:1", "execute:2", "execute:3", "execute:4", "tick:4"],
    ],
    [
      "resets fails when stopped",
      ["executeAndReschedule", "tick", "stop", "executeAndReschedule", "tick"],
      [1, 2],
      [
        "task",
        "executeAndReschedule:0",
        "tick:1",
        "stop:0",
        "executeAndReschedule:1",
        "task",
        "tick:1",
      ],
    ],
    [
      "stops without a schedule",
      ["stop", "execute", "stop"],
      [0],
      ["stop:0", "execute:1", "stop:1"],
    ],
  ])("%s", (_, steps, failingRuns, expected) => {
    const log: string[] = [];
    let run = 0;
    const executor = new IntervalExecutor(
      () => log.push("task"),
      () => !failingRuns.includes(run++),
      1000,
      3,
    );
    for (const step of steps) {
      if (step === "tick") vi.advanceTimersByTime(1000);
      else executor[step]();
      log.push(`${step}:${String(executor.failCount)}`);
    }
    expect(log).toEqual(expected);
  });

  it("replaces the interval when scheduled twice", () => {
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
