import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOADING_STATUS, type LoadingStatus } from "../core/domain/enums";
import { LoadingIndicator } from "./LoadingIndicator";

describe("LoadingIndicator", () => {
  it.each<[LoadingStatus, string | null]>([
    [LOADING_STATUS.IN_PROGRESS, "Loading..."],
    [LOADING_STATUS.ERROR, "Failed to load data"],
    [LOADING_STATUS.NONE, null],
    [LOADING_STATUS.COMPLETE, null],
  ])("shows the %s indicator", (status, name) => {
    const { container } = render(<LoadingIndicator status={status} />);

    expect(container.firstElementChild).toHaveClass(
      "container-indicator-loading-default",
      "indicator-loading-scroll-infinite",
    );
    if (name === null) {
      expect(screen.queryByRole("status")).toBeNull();
    } else {
      expect(screen.getByRole("status", { name })).toHaveClass(
        "indicator-loading",
        status.className,
      );
    }
  });
});
