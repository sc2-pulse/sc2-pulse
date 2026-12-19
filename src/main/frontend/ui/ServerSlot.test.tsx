import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ServerSlot } from "./ServerSlot";

function addTemplate(id: string, html: string) {
  const template = document.createElement("template");
  template.id = id;
  template.innerHTML = html;
  document.body.append(template);
}

afterEach(() => {
  for (const template of document.querySelectorAll("template"))
    template.remove();
});

describe("ServerSlot", () => {
  it("clones the template's markup into place", () => {
    addTemplate("slot-message", "<aside><b>Maintenance</b> tonight</aside>");

    const { container } = render(<ServerSlot id="slot-message" />);

    expect(screen.getByRole("complementary")).toHaveTextContent(
      "Maintenance tonight",
    );
    expect(container.firstElementChild).toHaveStyle({ display: "contents" });
    // The template keeps its content for later clones.
    const template = document.getElementById("slot-message");
    expect(template).toBeInstanceOf(HTMLTemplateElement);
    expect((template as HTMLTemplateElement).content.childElementCount).toBe(1);
  });

  it("renders nothing without its template", () => {
    const onInserted = vi.fn();
    const { container } = render(
      <ServerSlot id="slot-missing" onInserted={onInserted} />,
    );

    expect(container.firstElementChild).toBeEmptyDOMElement();
    expect(onInserted).not.toHaveBeenCalled();
  });

  it("calls back with the inserted markup", () => {
    addTemplate("slot-ad", '<ins class="adsbygoogle"></ins>');
    const onInserted = vi.fn();

    render(<ServerSlot id="slot-ad" onInserted={onInserted} />);

    expect(onInserted).toHaveBeenCalledOnce();
    const [inserted] = onInserted.mock.lastCall as [HTMLElement];
    expect(inserted.querySelector("ins.adsbygoogle")).not.toBeNull();
  });

  it("hides the markup, keeping it", () => {
    addTemplate("slot-message", "<aside>Message</aside>");

    const { container, rerender } = render(
      <ServerSlot id="slot-message" hidden />,
    );

    expect(container.firstElementChild).toHaveClass("d-none");
    rerender(<ServerSlot id="slot-message" />);
    expect(container.firstElementChild).not.toHaveClass("d-none");
    expect(screen.getByRole("complementary")).toHaveTextContent("Message");
  });
});
