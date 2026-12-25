import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Popover } from "./Popover";
import { Tooltip } from "./Tooltip";

describe("Tooltip", () => {
  it("shows a Bootstrap tooltip in the body on hover and hides it on leave", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Loading...">
        {(props) => (
          <button type="button" {...props}>
            trigger
          </button>
        )}
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "trigger" });
    expect(screen.queryByRole("tooltip")).toBeNull();

    await user.hover(trigger);

    const tooltip = screen.getByRole("tooltip");
    expect(tooltip.parentElement).toBe(document.body);
    expect(tooltip).toHaveClass("tooltip", "fade");
    expect(tooltip.querySelector(".tooltip-inner")).toHaveTextContent(
      "Loading...",
    );
    expect(tooltip.querySelector(".arrow")).not.toBeNull();
    expect(trigger).toHaveAccessibleDescription("Loading...");
    await waitFor(() => {
      expect(tooltip).toHaveClass("show");
    });
    expect(tooltip.className).toMatch(/bs-tooltip-(top|right|bottom|left)/);

    await user.unhover(trigger);
    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
    expect(trigger).not.toHaveAttribute("aria-describedby");

    await user.hover(trigger);
    expect(screen.getByRole("tooltip")).toHaveTextContent("Loading...");
  });

  it("stays open when the pointer returns while it fades out", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Help">
        {(props) => (
          <button type="button" {...props}>
            trigger
          </button>
        )}
      </Tooltip>,
    );
    const trigger = screen.getByRole("button", { name: "trigger" });
    await user.hover(trigger);
    const tooltip = screen.getByRole("tooltip");
    await waitFor(() => {
      expect(tooltip).toHaveClass("show");
    });

    await user.unhover(trigger);
    expect(tooltip).not.toHaveClass("show");
    await user.hover(trigger);
    // Longer than the fade.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });

    expect(screen.getByRole("tooltip")).toBe(tooltip);
    expect(tooltip).toHaveClass("show");
  });

  it("shows on keyboard focus and hides on Esc without moving focus", async () => {
    const user = userEvent.setup();
    render(
      <Tooltip content="Help">
        {(props) => (
          <button type="button" {...props}>
            trigger
          </button>
        )}
      </Tooltip>,
    );

    await user.tab();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Help");
    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("tooltip")).toBeNull();
    });
    expect(screen.getByRole("button", { name: "trigger" })).toHaveFocus();
  });

  it("follows the controlled open prop", async () => {
    const { rerender } = render(
      <Tooltip content="Copied!" open={false}>
        {(props) => <span {...props}>text</span>}
      </Tooltip>,
    );
    expect(screen.queryByRole("tooltip")).toBeNull();

    rerender(
      <Tooltip content="Copied!" open>
        {(props) => <span {...props}>text</span>}
      </Tooltip>,
    );

    expect(screen.getByRole("tooltip")).toHaveTextContent("Copied!");
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  });
});

describe("Popover", () => {
  it("shows a Bootstrap popover with header and rich body on hover", async () => {
    const user = userEvent.setup();
    render(
      <Popover
        title="Rank"
        content={
          <table>
            <tbody>
              <tr>
                <td>Global</td>
              </tr>
            </tbody>
          </table>
        }
      >
        {(props) => (
          <button type="button" {...props}>
            1
          </button>
        )}
      </Popover>,
    );

    await user.hover(screen.getByText("1"));

    const popover = screen.getByRole("tooltip");
    expect(popover.parentElement).toBe(document.body);
    expect(popover).toHaveClass("popover", "fade");
    expect(popover.className).toMatch(/bs-popover-(top|right|bottom|left)/);
    expect(popover.querySelector(".popover-header")).toHaveTextContent("Rank");
    expect(popover.querySelector(".popover-body table")).toHaveTextContent(
      "Global",
    );
  });

  it("omits the header without a title", async () => {
    const user = userEvent.setup();
    render(
      <Popover content="body">
        {(props) => (
          <button type="button" {...props}>
            trigger
          </button>
        )}
      </Popover>,
    );

    await user.hover(screen.getByText("trigger"));

    expect(
      screen.getByRole("tooltip").querySelector(".popover-header"),
    ).toBeNull();
  });
});
