import * as luxon from "luxon";
import { Duration } from "luxon";
import type { DurationLikeObject } from "luxon";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toLargestUnitString } from "../../core/time/duration";
import { IntervalExecutor } from "../../core/time/intervalExecutor";
import { loadLegacyScripts } from "./loadLegacyScripts";

describe("toLargestUnitString", () => {
  // Legacy patches the prototype of the luxon it gets; this file's copy only.
  loadLegacyScripts(["LuxonConfig.js"], [], { luxon });
  const legacyToLargestUnitString = (duration: Duration, length?: number) =>
    (
      Reflect.get(duration, "toLargestUnitString") as (
        length?: number,
      ) => string
    ).call(duration, length);

  it.each<[DurationLikeObject, number | undefined]>([
    [{ milliseconds: 0 }, undefined],
    [{ milliseconds: 999 }, undefined],
    [{ seconds: 59 }, 1],
    [{ minutes: 61 }, undefined],
    [{ hours: 25 }, 5],
    [{ days: 45 }, undefined],
    [{ days: 400 }, 10],
    [{ milliseconds: 1000 * 60 * 60 * 24 * 3 + 5 }, undefined],
    [{ months: 13 }, undefined],
  ])("%j, %s like legacy", (units, length) => {
    const duration = Duration.fromObject(units);
    expect(toLargestUnitString(duration, length)).toBe(
      legacyToLargestUnitString(duration, length),
    );
  });
});

interface LegacyIntervalExecutor {
  execute(): void;
  stop(): void;
  schedule(): void;
  executeAndReschedule(): void;
  failCount: number;
}

type Step = "execute" | "stop" | "executeAndReschedule" | "tick";

/** Runs the steps; the condition fails on the listed run numbers. */
function run(
  create: (
    task: () => void,
    shouldRun: () => boolean,
  ) => {
    execute(): void;
    stop(): void;
    executeAndReschedule(): void;
    readonly failCount: number;
  },
  steps: readonly Step[],
  failingChecks: ReadonlySet<number>,
) {
  const log: string[] = [];
  let check = 0;
  const executor = create(
    () => log.push("task"),
    () => !failingChecks.has(check++),
  );
  for (const step of steps) {
    if (step === "tick") vi.advanceTimersByTime(1000);
    else executor[step]();
    log.push(`${step}:${String(executor.failCount)}`);
  }
  return log;
}

describe("IntervalExecutor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const { IntervalExecutor: Legacy } = loadLegacyScripts(
    ["IntervalExecutor.js"],
    ["IntervalExecutor"],
    // Legacy calls window.setInterval; read the faked timers at call time.
    {
      window: {
        setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
        clearInterval: (id: ReturnType<typeof setInterval>) => {
          clearInterval(id);
        },
      },
    },
  ) as {
    IntervalExecutor: new (
      task: () => void,
      shouldRun: () => boolean,
      interval: number,
      maxFails: number,
    ) => LegacyIntervalExecutor;
  };

  it.each<[string, Step[], number[]]>([
    ["runs every interval", ["executeAndReschedule", "tick", "tick"], []],
    [
      "stops after max fails",
      ["executeAndReschedule", "tick", "tick", "tick", "tick", "tick"],
      [1, 2, 3],
    ],
    [
      "doesn't stop an unscheduled executor",
      ["execute", "execute", "execute", "execute", "tick"],
      [0, 1, 2, 3],
    ],
    [
      "resets fails when stopped",
      ["executeAndReschedule", "tick", "stop", "executeAndReschedule", "tick"],
      [1, 2],
    ],
    ["stop without schedule", ["stop", "execute", "stop"], [0]],
  ])("%s like legacy", (_, steps, failingChecks) => {
    const failing = new Set(failingChecks);
    const port = run(
      (task, shouldRun) => new IntervalExecutor(task, shouldRun, 1000, 3),
      steps,
      failing,
    );
    vi.clearAllTimers();
    const legacy = run(
      (task, shouldRun) => new Legacy(task, shouldRun, 1000, 3),
      steps,
      failing,
    );
    expect(port).toEqual(legacy);
  });
});
