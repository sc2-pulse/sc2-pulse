import { render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Dropdown, DropdownItem, type DropdownProps } from "./Dropdown";

function renderDropdown(
  props: Partial<DropdownProps> = {},
  onSelect: () => void = vi.fn(),
) {
  render(
    <>
      <button type="button">outside</button>
      <Dropdown
        direction="up"
        align="end"
        toggle={(toggleProps) => (
          <span
            role="button"
            tabIndex={0}
            className="dropdown-toggle"
            {...toggleProps}
          >
            Copy
          </span>
        )}
        {...props}
      >
        <DropdownItem onSelect={onSelect}>characterId</DropdownItem>
        <DropdownItem href="https://example.com/x" target="_blank">
          link
        </DropdownItem>
        <form>
          <input aria-label="filter" />
        </form>
      </Dropdown>
    </>,
  );
  return {
    toggle: screen.getByRole("button", { name: "Copy" }),
    menu: () => document.querySelector(".dropdown-menu"),
  };
}

describe("Dropdown", () => {
  it("renders Bootstrap markup and toggles the menu", async () => {
    const user = userEvent.setup();
    const { toggle, menu } = renderDropdown();
    expect(toggle.parentElement).toHaveClass("dropup");
    expect(menu()).toHaveClass("dropdown-menu", "dropdown-menu-right");
    expect(menu()).not.toHaveClass("show");
    expect(menu()).toHaveAttribute("aria-labelledby", toggle.id);
    expect(toggle).toHaveAttribute("aria-haspopup", "true");
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);

    expect(menu()).toHaveClass("show");
    expect(toggle.parentElement).toHaveClass("show");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => {
      expect(menu()).toHaveAttribute("x-placement", "top-end");
    });

    await user.click(toggle);
    expect(menu()).not.toHaveClass("show");
  });

  it("uses a btn-group container when grouped", () => {
    const { toggle } = renderDropdown({ group: true, direction: "down" });

    expect(toggle.parentElement).toHaveClass("btn-group");
    expect(toggle.parentElement).not.toHaveClass("dropup");
  });

  it("closes on outside clicks and item clicks, not on form clicks", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    const { toggle, menu } = renderDropdown({}, onSelect);

    await user.click(toggle);
    await user.click(screen.getByRole("textbox", { name: "filter" }));
    expect(menu()).toHaveClass("show");

    await user.click(screen.getByRole("button", { name: "characterId" }));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(menu()).not.toHaveClass("show");

    await user.click(toggle);
    await user.click(screen.getByRole("button", { name: "outside" }));
    expect(menu()).not.toHaveClass("show");
  });

  it("supports the Bootstrap keyboard interaction", async () => {
    const user = userEvent.setup();
    const { toggle, menu } = renderDropdown();
    toggle.focus();

    await user.keyboard("{Enter}");
    expect(menu()).toHaveClass("show");
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("button", { name: "characterId" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("link", { name: "link" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("link", { name: "link" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: "characterId" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(menu()).not.toHaveClass("show");
    expect(toggle).toHaveFocus();
  });

  it("opens and focuses the first item on ArrowDown from the toggle", async () => {
    const user = userEvent.setup();
    const { toggle, menu } = renderDropdown();
    toggle.focus();

    await user.keyboard("{ArrowDown}");

    expect(menu()).toHaveClass("show");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "characterId" })).toHaveFocus();
    });
  });

  it("renders link items with noopener for new tabs", () => {
    renderDropdown();

    const link = screen.getByRole("link", { name: "link", hidden: true });
    expect(link).toHaveClass("dropdown-item");
    expect(link).toHaveAttribute("rel", "noopener");
  });
});
