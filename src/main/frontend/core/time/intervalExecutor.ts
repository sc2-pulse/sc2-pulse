// Port of legacy static/script/IntervalExecutor.js: runs a task on an
// interval while a condition holds, and stops after `maxFails` checks failed.

export class IntervalExecutor {
  readonly #task: () => void;
  readonly #shouldRun: () => boolean;
  readonly #intervalMillis: number;
  readonly #maxFails: number;
  #failCount = 0;
  #intervalId: ReturnType<typeof setInterval> | null = null;

  constructor(
    task: () => void,
    shouldRun: () => boolean,
    intervalMillis: number,
    maxFails: number,
  ) {
    this.#task = task;
    this.#shouldRun = shouldRun;
    this.#intervalMillis = intervalMillis;
    this.#maxFails = maxFails;
  }

  get failCount(): number {
    return this.#failCount;
  }

  get isScheduled(): boolean {
    return this.#intervalId !== null;
  }

  execute(): void {
    if (this.#shouldRun()) {
      this.#task();
    } else {
      this.#failCount += 1;
    }
    if (this.#failCount >= this.#maxFails) this.stop();
  }

  /** Like legacy, the fail count only resets when a schedule is stopped. */
  stop(): void {
    if (this.#intervalId === null) return;

    clearInterval(this.#intervalId);
    this.#intervalId = null;
    this.#failCount = 0;
  }

  schedule(): void {
    // Legacy overwrote the previous interval id and leaked the interval.
    this.stop();
    this.#intervalId = setInterval(() => {
      this.execute();
    }, this.#intervalMillis);
  }

  executeAndReschedule(): void {
    this.stop();
    this.execute();
    this.schedule();
  }
}
