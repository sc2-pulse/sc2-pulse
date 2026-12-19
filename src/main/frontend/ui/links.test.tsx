import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppLink, NavigatorProvider } from "./links";

function renderLink(props: Partial<Parameters<typeof AppLink>[0]> = {}) {
  const navigate = vi.fn();
  render(
    <NavigatorProvider navigate={navigate}>
      <AppLink href="/stats/online" {...props}>
        Online
      </AppLink>
    </NavigatorProvider>,
  );
  return navigate;
}

describe("AppLink", () => {
  it("navigates in-app on a plain click", async () => {
    const user = userEvent.setup();
    const navigate = renderLink();

    await user.click(screen.getByRole("link", { name: "Online" }));

    expect(navigate).toHaveBeenCalledWith("/stats/online", {
      replace: undefined,
    });
    expect(screen.getByRole("link")).toHaveAttribute("href", "/stats/online");
  });

  it("replaces the history entry when asked", async () => {
    const user = userEvent.setup();
    const navigate = renderLink({ replace: true });

    await user.click(screen.getByRole("link", { name: "Online" }));

    expect(navigate).toHaveBeenCalledWith("/stats/online", { replace: true });
  });

  it.each([["{Control>}"], ["{Meta>}"], ["{Shift>}"], ["{Alt>}"]])(
    "leaves a click with %s to the browser",
    async (modifier) => {
      const user = userEvent.setup();
      const navigate = renderLink();
      // The browser would open a tab; happy-dom navigates nowhere.
      const link = screen.getByRole("link", { name: "Online" });
      link.addEventListener("click", (event) => {
        event.preventDefault();
      });

      await user.keyboard(modifier);
      await user.click(link);

      expect(navigate).not.toHaveBeenCalled();
    },
  );

  it("leaves links to other windows to the browser", async () => {
    const user = userEvent.setup();
    const navigate = renderLink({
      target: "_blank",
      onClick: (event) => {
        event.preventDefault();
      },
    });

    await user.click(screen.getByRole("link", { name: "Online" }));

    expect(navigate).not.toHaveBeenCalled();
  });

  it("lets its own click handler cancel the navigation", async () => {
    const user = userEvent.setup();
    const navigate = renderLink({
      onClick: (event) => {
        event.preventDefault();
      },
    });

    await user.click(screen.getByRole("link", { name: "Online" }));

    expect(navigate).not.toHaveBeenCalled();
  });
});
