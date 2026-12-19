import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { TabNav, TabPanes, Tabs, type TabItem } from "./Tabs";

const ITEMS: readonly TabItem[] = [
  { id: "player-stats-mmr", label: "MMR", content: <input aria-label="mmr" /> },
  { id: "player-stats-history", label: "History", content: "history" },
  { id: "player-stats-matches", label: "Matches", content: "matches" },
];

function Harness({ onSelect }: { onSelect?: (id: string) => void }) {
  const [activeId, setActiveId] = useState("player-stats-mmr");
  return (
    <Tabs
      items={ITEMS}
      activeId={activeId}
      label="Character"
      onSelect={(id) => {
        onSelect?.(id);
        setActiveId(id);
      }}
    />
  );
}

describe("Tabs", () => {
  it("renders Bootstrap pill markup with legacy ids", () => {
    render(<Harness />);

    const tab = screen.getByRole("tab", { name: "MMR" });
    expect(tab).toHaveAttribute("id", "player-stats-mmr-tab");
    expect(tab).toHaveAttribute("href", "#player-stats-mmr");
    expect(tab).toHaveAttribute("aria-controls", "player-stats-mmr");
    expect(tab).toHaveClass("nav-link", "active");
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tablist", { name: "Character" })).toHaveClass(
      "nav",
      "nav-pills",
    );
    const panel = screen.getByRole("tabpanel", { name: "MMR" });
    expect(panel).toHaveAttribute("id", "player-stats-mmr");
    expect(panel).toHaveClass("tab-pane", "fade", "show", "active");
  });

  it("selects a tab on click without following the hash link", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<Harness onSelect={onSelect} />);

    await user.click(screen.getByRole("tab", { name: "History" }));

    expect(onSelect).toHaveBeenCalledWith("player-stats-history");
    expect(window.location.hash).toBe("");
    expect(screen.getByRole("tab", { name: "History" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tabpanel", { name: "History" })).toHaveTextContent(
      "history",
    );
    expect(screen.getByRole("tab", { name: "MMR" })).not.toHaveClass("active");
  });

  it("doesn't reselect the active tab", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<Harness onSelect={onSelect} />);

    await user.click(screen.getByRole("tab", { name: "MMR" }));

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("mounts panes on first activation and keeps their state", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByText("matches")).toBeNull();
    await user.type(screen.getByRole("textbox", { name: "mmr" }), "kept");

    await user.click(screen.getByRole("tab", { name: "Matches" }));
    await user.click(screen.getByRole("tab", { name: "MMR" }));

    expect(screen.getByRole("textbox", { name: "mmr" })).toHaveValue("kept");
    expect(document.getElementById("player-stats-matches")).toHaveTextContent(
      "matches",
    );
  });

  it("moves selection and focus with arrow, Home and End keys", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.tab();
    expect(screen.getByRole("tab", { name: "MMR" })).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "History" })).toHaveFocus();
    expect(screen.getByRole("tab", { name: "History" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Matches" })).toHaveFocus();
    await user.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "MMR" })).toHaveFocus();
    await user.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Matches" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("keeps only the active tab in the tab order", () => {
    render(<Harness />);

    expect(screen.getByRole("tab", { name: "MMR" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("tab", { name: "History" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });
});

describe("TabNav", () => {
  const ROUTE_ITEMS = [
    { id: "stats", label: "Stats", href: "/" },
    { id: "online", label: "Online", href: "/stats/online" },
  ];

  it("renders route tabs as real links", () => {
    render(<TabNav items={ROUTE_ITEMS} activeId="stats" onSelect={vi.fn()} />);

    expect(screen.getByRole("tab", { name: "Online" })).toHaveAttribute(
      "href",
      "/stats/online",
    );
  });

  it("selects on a plain click, leaves a modified one to the browser", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<TabNav items={ROUTE_ITEMS} activeId="stats" onSelect={onSelect} />);
    const online = screen.getByRole("tab", { name: "Online" });
    // The browser would open a tab; happy-dom navigates nowhere.
    online.addEventListener("click", (event) => {
      event.preventDefault();
    });

    await user.keyboard("{Control>}");
    await user.click(online);
    await user.keyboard("{/Control}");
    expect(onSelect).not.toHaveBeenCalled();

    await user.click(online);
    expect(onSelect).toHaveBeenCalledWith("online");
  });

  it("has no selected tab without an active one, the first is focusable", () => {
    render(<TabNav items={ROUTE_ITEMS} activeId={null} onSelect={vi.fn()} />);

    expect(screen.getByRole("tab", { name: "Stats" })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByRole("tab", { name: "Stats" })).toHaveAttribute(
      "tabindex",
      "0",
    );
    expect(screen.getByRole("tab", { name: "Online" })).toHaveAttribute(
      "tabindex",
      "-1",
    );
  });
});

describe("TabPanes", () => {
  it("mounts nothing without an active pane", () => {
    render(
      <TabPanes
        panes={[{ id: "stats", content: "stats content" }]}
        activeId={null}
        className="tab-content-main"
      />,
    );

    expect(document.querySelector(".tab-content")).toHaveClass(
      "tab-content-main",
    );
    expect(screen.queryByText("stats content")).toBeNull();
    expect(document.getElementById("stats")).not.toHaveClass("active");
  });

  it("mounts eager panes before their first activation", () => {
    render(
      <TabPanes
        panes={[
          { id: "ladder", content: "ladder content" },
          { id: "race", content: "race content", eager: true },
        ]}
        activeId="ladder"
      />,
    );

    expect(document.getElementById("race")).toHaveTextContent("race content");
    expect(document.getElementById("race")).not.toHaveClass("active");
  });
});
