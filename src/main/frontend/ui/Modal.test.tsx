import { act, render, screen, waitFor } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Modal, type ModalProps } from "./Modal";

type HarnessProps = Omit<ModalProps, "open" | "onClose" | "title"> & {
  onClose?: () => void;
};

function Harness({ onClose, ...props }: HarnessProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        open
      </button>
      <button type="button">outside</button>
      <Modal
        {...props}
        open={open}
        title="Title"
        onClose={() => {
          onClose?.();
          setOpen(false);
        }}
      >
        <input aria-label="inside" />
      </Modal>
    </>
  );
}

async function openModal(props: HarnessProps = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  await user.click(screen.getByRole("button", { name: "open" }));
  return user;
}

afterEach(() => {
  document.body.className = "";
  document.body.removeAttribute("style");
});

describe("popup Modal", () => {
  it("renders an accessible dialog in the body and locks the body", async () => {
    await openModal({ id: "modal-test", size: "xl", centered: true });

    const dialog = screen.getByRole("dialog", { name: "Title" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("id", "modal-test");
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog.querySelector(".modal-dialog")).toHaveClass(
      "modal-dialog",
      "modal-dialog-centered",
      "modal-xl",
    );
    expect(document.body).toHaveClass("modal-open");
    expect(document.body).not.toHaveClass("modal-open-no-popup");
    await waitFor(() => {
      expect(dialog).toHaveClass("modal", "fade", "show");
    });
    expect(document.querySelector(".modal-backdrop")).toHaveClass("show");
  });

  it.each([
    [
      "the close button",
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole("button", { name: "Close" })),
    ],
    [
      "Esc",
      (user: ReturnType<typeof userEvent.setup>) => user.keyboard("{Escape}"),
    ],
    [
      "a backdrop click",
      (user: ReturnType<typeof userEvent.setup>) =>
        user.click(screen.getByRole("dialog")),
    ],
  ])("closes on %s", async (_, close) => {
    const onClose = vi.fn();
    const user = await openModal({ onClose });

    await close(user);

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("doesn't close on clicks inside the dialog", async () => {
    const onClose = vi.fn();
    const user = await openModal({ onClose });

    await user.click(screen.getByRole("textbox", { name: "inside" }));
    await user.click(screen.getByRole("heading", { name: "Title" }));

    expect(onClose).not.toHaveBeenCalled();
  });

  it("fades out, then unmounts and unlocks the body", async () => {
    const user = await openModal();
    const dialog = screen.getByRole("dialog");

    await user.keyboard("{Escape}");

    expect(dialog).not.toHaveClass("show");
    expect(dialog).toBeInTheDocument();
    await waitFor(() => {
      expect(dialog).not.toBeInTheDocument();
    });
    expect(document.querySelector(".modal-backdrop")).toBeNull();
    expect(document.body).not.toHaveClass("modal-open");
  });

  it("keeps modal-open while a legacy modal is still shown", async () => {
    const legacy = document.createElement("div");
    legacy.className = "modal show";
    document.body.append(legacy);
    document.body.classList.add("modal-open");
    const user = await openModal();

    await user.keyboard("{Escape}");

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(document.body).toHaveClass("modal-open");
    legacy.remove();
  });

  it("moves focus into the dialog, traps it and restores it on close", async () => {
    const user = await openModal();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveFocus();

    act(() => {
      screen.getByRole("button", { name: "outside", hidden: true }).focus();
    });
    expect(dialog).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "open" })).toHaveFocus();
  });

  it("lets other modals take focus", async () => {
    const legacy = document.createElement("div");
    legacy.className = "modal show";
    const legacyInput = document.createElement("input");
    legacy.append(legacyInput);
    document.body.append(legacy);
    await openModal();

    act(() => {
      legacyInput.focus();
    });

    expect(legacyInput).toHaveFocus();
    legacy.remove();
  });

  it("shows the back button only with a handler", async () => {
    const onBack = vi.fn();
    const user = await openModal({ onBack });

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe("embedded Modal", () => {
  it("renders in place without a backdrop and marks the body", async () => {
    const { container } = render(
      <Modal open embedded id="player-info" title="Player" onClose={vi.fn()}>
        body
      </Modal>,
    );

    const dialog = screen.getByRole("dialog", { name: "Player" });
    expect(container).toContainElement(dialog);
    expect(dialog).toHaveClass("modal", "no-popup", "mb-3", "show");
    expect(dialog).not.toHaveClass("fade");
    expect(dialog).not.toHaveAttribute("aria-modal");
    expect(document.querySelector(".modal-backdrop")).toBeNull();
    await waitFor(() => {
      expect(document.body).toHaveClass("modal-open", "modal-open-no-popup");
    });
  });

  it("closes on Esc and unlocks the body when closed", async () => {
    const user = await openModal({ embedded: true });
    const input = screen.getByRole("textbox", { name: "inside" });
    await user.click(input);

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body).not.toHaveClass("modal-open");
    expect(document.body).not.toHaveClass("modal-open-no-popup");
  });
});
