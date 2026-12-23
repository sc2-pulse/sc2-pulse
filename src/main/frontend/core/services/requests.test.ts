import { describe, expect, it } from "vitest";
import { ApiVersionChangedError } from "../api/errors";
import { ifCurrent } from "./requests";

describe("ifCurrent", () => {
  it("passes the outcome of a current request", async () => {
    const error = new Error("failed");

    await expect(
      ifCurrent(Promise.resolve(null), () => true),
    ).resolves.toBeNull();
    await expect(ifCurrent(Promise.reject(error), () => true)).rejects.toBe(
      error,
    );
  });

  it("drops the outcome of a superseded request", async () => {
    await expect(
      ifCurrent(Promise.resolve(1), () => false),
    ).resolves.toBeUndefined();
    await expect(
      ifCurrent(Promise.reject(new Error("failed")), () => false),
    ).resolves.toBeUndefined();
  });

  it("reports a changed server version even if superseded", async () => {
    const error = new ApiVersionChangedError("2");

    await expect(ifCurrent(Promise.reject(error), () => false)).rejects.toBe(
      error,
    );
  });
});
