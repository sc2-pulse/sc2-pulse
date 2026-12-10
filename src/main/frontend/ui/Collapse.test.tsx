import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Collapse, collapseTriggerProps } from "./Collapse";

function Harness({ open }: { open: boolean }) {
  return (
    <>
      <a href="#form-ladder" {...collapseTriggerProps("form-ladder", open)}>
        Filters
      </a>
      <Collapse open={open} id="form-ladder" className="mb-3">
        content
      </Collapse>
    </>
  );
}

const content = () => screen.getByText("content");

describe("Collapse", () => {
  it.each([
    [true, "collapse show"],
    [false, "collapse"],
  ])("renders open=%s without a transition", (open, classes) => {
    render(<Harness open={open} />);

    expect(content()).toHaveClass("mb-3", ...classes.split(" "));
    expect(content()).not.toHaveClass("collapsing");
    expect(content()).not.toHaveAttribute("style");
  });

  it("transitions through collapsing when opened and closed", async () => {
    const { rerender } = render(<Harness open={false} />);

    rerender(<Harness open />);
    expect(content()).toHaveClass("collapsing");
    expect(content()).not.toHaveClass("collapse");
    await waitFor(() => {
      expect(content()).toHaveClass("collapse", "show");
    });
    expect(content()).not.toHaveAttribute("style");

    rerender(<Harness open={false} />);
    expect(content()).toHaveClass("collapsing");
    await waitFor(() => {
      expect(content()).toHaveClass("collapse");
    });
    expect(content()).not.toHaveClass("show");
    expect(content()).not.toHaveClass("collapsing");
  });

  it("keeps the content mounted while collapsed", () => {
    render(<Harness open={false} />);

    expect(content()).toBeInTheDocument();
  });

  it("marks the trigger with aria-expanded and the legacy collapsed class", () => {
    const { rerender } = render(<Harness open={false} />);
    const trigger = screen.getByRole("link", { name: "Filters" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-controls", "form-ladder");
    expect(trigger).toHaveClass("collapsed");

    rerender(<Harness open />);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).not.toHaveClass("collapsed");
  });
});
