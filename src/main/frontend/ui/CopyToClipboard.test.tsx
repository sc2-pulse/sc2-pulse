import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { COPIED_TOOLTIP_MILLIS, CopyToClipboard } from "./CopyToClipboard";

describe("CopyToClipboard", () => {
  it("copies its text and confirms with a temporary tooltip", async () => {
    const user = userEvent.setup();
    render(<CopyToClipboard text="Serral#123" className="tag" />);
    const button = screen.getByRole("button", { name: "Serral#123" });
    expect(button).toHaveClass("copy-to-clipboard", "tag");

    await user.click(button);

    await expect(navigator.clipboard.readText()).resolves.toBe("Serral#123");
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Copied!");
    await act(async () => {
      await new Promise((resolve) =>
        setTimeout(resolve, COPIED_TOOLTIP_MILLIS),
      );
    });
    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
  });

  it("restarts the confirmation on repeated copies", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({
      advanceTimers: (ms) => vi.advanceTimersByTime(ms),
    });
    render(<CopyToClipboard text="id" />);
    const button = screen.getByRole("button", { name: "id" });

    await user.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COPIED_TOOLTIP_MILLIS - 100);
    });
    await user.click(button);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(COPIED_TOOLTIP_MILLIS - 100);
    });

    expect(screen.getByRole("tooltip")).toHaveTextContent("Copied!");
    vi.useRealTimers();
  });
});
