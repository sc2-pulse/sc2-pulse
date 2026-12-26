import { describe, expect, it, vi } from "vitest";
import { ApiError, ApiVersionChangedError } from "../../core/api/errors";
import { createRequestStatus } from "./requestStatus";

describe("createRequestStatus", () => {
  it("counts running requests and resolves true on success", async () => {
    const status = createRequestStatus();
    let resolve: () => void = () => undefined;
    const task = status.run(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );

    expect(status.getState().pending).toBe(1);
    expect(status.getState().blocking).toBe(1);
    resolve();

    await expect(task).resolves.toBe(true);
    expect(status.getState()).toEqual({
      pending: 0,
      awaited: 0,
      blocking: 0,
      error: null,
      versionChanged: false,
    });
  });

  it("counts a request with its own indicator as not blocking", async () => {
    const status = createRequestStatus();
    const error = new Error("failed");

    const task = status.runInView(() => Promise.reject(error));

    expect(status.getState()).toMatchObject({ pending: 1, blocking: 0 });
    await expect(task).resolves.toBe(false);
    expect(status.getState()).toMatchObject({
      pending: 0,
      blocking: 0,
      error: "failed",
    });
  });

  it("shows a failure's message, marks the page and resolves false", async () => {
    const onError = vi.fn();
    const status = createRequestStatus(onError);
    const error = new Error("Invalid parameters: region=XX");

    await expect(status.run(() => Promise.reject(error))).resolves.toBe(false);

    expect(status.getState().error).toBe("Invalid parameters: region=XX");
    expect(status.getState().pending).toBe(0);
    expect(onError).toHaveBeenCalledWith(error);
    status.dismissError();
    expect(status.getState().error).toBeNull();
  });

  it("uses the legacy texts of known statuses", async () => {
    const status = createRequestStatus();

    await status.run(() =>
      Promise.reject(new ApiError(409, "Conflict", "/api/x")),
    );

    expect(status.getState().error).toMatch(/^409 Conflict\. /);
  });

  it("asks to reload on a version change instead of showing an error", async () => {
    const onError = vi.fn();
    const status = createRequestStatus(onError);

    await status.run(() => Promise.reject(new ApiVersionChangedError("2")));

    expect(status.getState()).toEqual({
      pending: 0,
      awaited: 0,
      blocking: 0,
      error: null,
      versionChanged: true,
    });
    expect(onError).not.toHaveBeenCalled();
  });

  it("notifies listeners of every change", async () => {
    const status = createRequestStatus();
    const listener = vi.fn();
    const unsubscribe = status.subscribe(listener);

    await status.run(() => Promise.resolve());
    unsubscribe();
    status.showError(new Error("x"));

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
