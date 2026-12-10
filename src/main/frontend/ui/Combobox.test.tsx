import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Combobox, type ComboboxOption } from "./Combobox";

const OPTIONS: readonly ComboboxOption[] = [
  { value: "6,0", label: "Grandmaster" },
  { value: "5,0", label: "Master 1" },
  { value: "4,0", label: "Diamond 1" },
  { value: "9,9", label: "Élite" },
];

function Harness({
  initial = [],
  onChange,
}: {
  initial?: string[];
  onChange?: (value: string[]) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <label htmlFor="stats-match-up-league">League</label>
      <Combobox
        id="stats-match-up-league"
        options={OPTIONS}
        value={value}
        onChange={(next) => {
          onChange?.(next);
          setValue(next);
        }}
      />
    </>
  );
}

const input = () => screen.getByRole("combobox", { name: "League" });
const choices = () =>
  Array.from(document.querySelectorAll(".select2-selection__choice")).map(
    (choice) => choice.getAttribute("title"),
  );

describe("Combobox", () => {
  it("renders select2 markup with a placeholder while empty", () => {
    render(<Harness />);

    expect(input()).toHaveAttribute("id", "stats-match-up-league");
    expect(input()).toHaveAttribute("placeholder", "Select an option");
    expect(input()).toHaveAttribute("aria-expanded", "false");
    expect(input().closest(".select2")).toHaveClass(
      "select2-container",
      "select2-container--default",
    );
    expect(input().closest(".select2-selection")).toHaveClass(
      "select2-selection--multiple",
    );
    expect(
      screen.queryByRole("button", { name: "Remove all items" }),
    ).toBeNull();
  });

  it("shows selections as choices without a placeholder", () => {
    render(<Harness initial={["6,0", "5,0"]} />);

    expect(choices()).toEqual(["Grandmaster", "Master 1"]);
    expect(input()).toHaveAttribute("placeholder", "");
  });

  it("opens on click and selects an option", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness onChange={onChange} />);

    await user.click(input());
    const listbox = screen.getByRole("listbox");
    expect(listbox.closest(".select2-container")).toHaveClass(
      "select2-container--open",
    );
    expect(input()).toHaveAttribute("aria-expanded", "true");
    expect(input().closest(".select2")).toHaveClass("select2-container--focus");
    await user.click(within(listbox).getByRole("option", { name: "Master 1" }));

    expect(onChange).toHaveBeenLastCalledWith(["5,0"]);
    expect(choices()).toEqual(["Master 1"]);
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input()).toHaveFocus();
  });

  it("unselects an already selected option", async () => {
    const user = userEvent.setup();
    render(<Harness initial={["6,0"]} />);

    await user.click(input());
    const option = screen.getByRole("option", { name: "Grandmaster" });
    expect(option).toHaveAttribute("aria-selected", "true");
    await user.click(option);

    expect(choices()).toEqual([]);
  });

  it("filters case- and diacritics-insensitively", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(input(), "eli");
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Élite"]);

    await user.clear(input());
    await user.type(input(), "MAST");
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Grandmaster", "Master 1"]);

    await user.type(input(), "x");
    expect(screen.getByRole("alert")).toHaveTextContent("No results found");
  });

  it("navigates and selects with the keyboard", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    input().focus();

    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    expect(input()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: "Grandmaster" }).id,
    );
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}");
    expect(screen.getByRole("option", { name: "Master 1" })).toHaveClass(
      "select2-results__option--highlighted",
    );
    await user.keyboard("{Enter}");

    expect(choices()).toEqual(["Master 1"]);
    await user.keyboard("{ArrowDown}{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("removes choices with their buttons, Backspace and clear all", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness initial={["6,0", "5,0", "4,0"]} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Remove Master 1" }));
    expect(choices()).toEqual(["Grandmaster", "Diamond 1"]);

    input().focus();
    await user.keyboard("{Backspace}");
    expect(choices()).toEqual(["Grandmaster"]);

    await user.click(screen.getByRole("button", { name: "Remove all items" }));
    expect(choices()).toEqual([]);
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("closes and clears the search when focus leaves", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(input(), "dia");
    await user.tab();

    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input()).toHaveValue("");
  });
});
