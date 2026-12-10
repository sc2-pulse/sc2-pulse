// @vitest-environment node
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { LOADING_STATUS } from "../../core/domain/enums";
import { paginationButtons } from "../../core/domain/pagination";
import { SettingsStore } from "../../core/settings/settingsStore";
import { MemoryStorage } from "../../core/settings/storage";
import { Collapse } from "../../ui/Collapse";
import { Combobox } from "../../ui/Combobox";
import { CopyToClipboard } from "../../ui/CopyToClipboard";
import { Dropdown, DropdownItem } from "../../ui/Dropdown";
import { FullscreenToggle } from "../../ui/FullscreenToggle";
import { LoadingIndicator } from "../../ui/LoadingIndicator";
import { Modal } from "../../ui/Modal";
import { Pagination } from "../../ui/Pagination";
import { SettingsProvider } from "../../ui/settings";
import { Popover } from "../../ui/Popover";
import { Table } from "../../ui/Table";
import { Tabs } from "../../ui/Tabs";
import { Tooltip } from "../../ui/Tooltip";
import { renderOnServer } from "./renderOnServer";

const noop = () => undefined;

// Open states are included: they must render (or defer portals) without a DOM.
const COMPONENTS: readonly [string, ReactNode][] = [
  [
    "popup Modal",
    <Modal open title="Title" onClose={noop}>
      body
    </Modal>,
  ],
  [
    "embedded Modal",
    <Modal open embedded title="Title" onClose={noop} onBack={noop}>
      body
    </Modal>,
  ],
  [
    "Tabs",
    <Tabs
      items={[
        { id: "a", label: "A", content: "a" },
        { id: "b", label: "B", content: "b" },
      ]}
      activeId="a"
      onSelect={noop}
    />,
  ],
  [
    "Collapse",
    <Collapse open id="c">
      content
    </Collapse>,
  ],
  [
    "Tooltip",
    <Tooltip content="tip" open>
      {(props) => <span {...props}>trigger</span>}
    </Tooltip>,
  ],
  [
    "Popover",
    <Popover title="title" content="content">
      {(props) => <span {...props}>trigger</span>}
    </Popover>,
  ],
  [
    "Dropdown",
    <Dropdown
      toggle={(props) => (
        <button type="button" {...props}>
          toggle
        </button>
      )}
    >
      <DropdownItem>item</DropdownItem>
    </Dropdown>,
  ],
  [
    "Combobox",
    <Combobox
      id="league"
      options={[{ value: "1", label: "One" }]}
      value={["1"]}
      onChange={noop}
    />,
  ],
  [
    "Pagination",
    <Pagination
      buttons={paginationButtons({}, 1, true)}
      label="navigation"
      anchor="#top"
      onNavigate={noop}
    />,
  ],
  [
    "LoadingIndicator",
    <LoadingIndicator status={LOADING_STATUS.IN_PROGRESS} />,
  ],
  ["CopyToClipboard", <CopyToClipboard text="text" />],
  ["FullscreenToggle", <FullscreenToggle targetId="chart" />],
  ["Table", <Table headers={["A"]} caption="caption" />],
];

describe("ui SSR smoke", () => {
  it.each(COMPONENTS)("renders %s on the server", (_, element) => {
    const settings = new SettingsStore(new MemoryStorage());
    expect(() =>
      renderOnServer(
        <SettingsProvider store={settings}>{element}</SettingsProvider>,
      ),
    ).not.toThrow();
  });
});
