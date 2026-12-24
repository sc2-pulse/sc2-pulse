import type { LoadingStatus } from "../../../core/domain/enums";
import { Modal, ModalCloseButton } from "../../../ui/Modal";
import { TabNav } from "../../../ui/Tabs";
import { VERSUS_MODAL_ID } from "../model";
import type { VersusShown } from "../urlQuery";
import { VersusView } from "./VersusView";

const VERSUS_PANE_ID = "versus";

export interface VersusOverlayProps {
  /** The URL's search: another pair of groups starts the view over. */
  search: string;
  /** Undefined until it's loaded and after a failure. */
  versus: VersusShown | undefined;
  /** The versus' request. */
  status: LoadingStatus;
  /** Changes when the shown versus is opened again: the view starts over. */
  reopened: number;
  /** Shows failed next matches. */
  showError: (error: unknown) => void;
  onClose: () => void;
  onBack: () => void;
}

/** The URL's search without the match types. */
function groupsOf(search: string): string {
  const groups = new URLSearchParams(search);
  groups.delete("matchType");
  return groups.toString();
}

/**
 * The versus view in the embedded overlay look (legacy `no-popup` modal
 * `#versus-modal` with its single "Versus" tab). Another match type of the same
 * groups keeps the shown versus until it's loaded.
 */
export function VersusOverlay({
  search,
  versus,
  status,
  reopened,
  showError,
  onClose,
  onBack,
}: VersusOverlayProps) {
  return (
    <Modal
      id={VERSUS_MODAL_ID}
      titleId={`${VERSUS_MODAL_ID}-title`}
      open
      embedded
      complex
      size="xl"
      onClose={onClose}
      onBack={onBack}
      title="Versus"
      footer={<ModalCloseButton onClick={onClose} />}
    >
      <nav aria-label="Versus">
        <TabNav
          items={[{ id: VERSUS_PANE_ID, label: "Versus" }]}
          activeId={VERSUS_PANE_ID}
          onSelect={() => undefined}
          navClassName="nav-fill mb-3 justify-content-center"
        />
      </nav>
      <div id={VERSUS_PANE_ID} className="tab-pane show active">
        <div>
          <section data-view-name="versus" data-view-title="Versus">
            <VersusView
              key={`${groupsOf(search)}-${String(reopened)}`}
              search={search}
              versus={versus}
              status={status}
              showError={showError}
            />
          </section>
        </div>
      </div>
    </Modal>
  );
}
