import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { paginationButtons } from "../core/domain/pagination";
import { Pagination } from "./Pagination";

function renderPagination(onNavigate = vi.fn()) {
  render(
    <Pagination
      buttons={paginationButtons({ before: "b", after: "a" }, 2, false)}
      label="Ladder navigation top"
      className="pagination-ladder"
      anchor="#generated-info-all"
      onNavigate={onNavigate}
    />,
  );
  return onNavigate;
}

describe("Pagination", () => {
  it("renders the legacy markup and the attributes Selenium selects by", () => {
    renderPagination();

    const nav = screen.getByRole("navigation", {
      name: "Ladder navigation top",
    });
    expect(nav).toHaveClass("pagination-container");
    expect(nav.querySelector("ul")).toHaveClass(
      "pagination",
      "pagination-ladder",
      "justify-content-center",
      "flex-wrap",
    );
    const next = screen.getByRole("link", { name: ">" });
    expect(next).toHaveClass("page-link");
    expect(next).toHaveAttribute("href", "#generated-info-all");
    expect(next).toHaveAttribute("data-page-count", "1");
    expect(next).toHaveAttribute("data-page-number", "2");
    expect(next.parentElement).toHaveClass("page-item", "enabled");
    expect(
      document.querySelector(
        'li.page-item:not(.disabled) a[data-page-count="-1"]',
      ),
    ).toHaveTextContent("<");
  });

  it("marks disabled buttons and ignores clicks on them", async () => {
    const user = userEvent.setup();
    const onNavigate = renderPagination();

    const last = screen.getByText("Last");
    expect(last.parentElement).toHaveClass("page-item", "disabled");
    expect(last).toHaveAttribute("aria-disabled", "true");
    await user.click(last);

    expect(onNavigate).not.toHaveBeenCalled();
  });

  it("navigates with the clicked button without following the anchor", async () => {
    const user = userEvent.setup();
    const onNavigate = renderPagination();

    await user.click(screen.getByRole("link", { name: ">" }));

    expect(onNavigate).toHaveBeenCalledWith(
      expect.objectContaining({ label: ">", params: { after: "a" } }),
    );
    expect(window.location.hash).toBe("");
  });
});
