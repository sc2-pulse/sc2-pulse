import { Modal, ModalCloseButton } from "../../../ui/Modal";
import { TabNav } from "../../../ui/Tabs";
import type { VersusController } from "../controller";
import { VERSUS_MODAL_ID } from "../model";
import { VersusView } from "./VersusView";

const VERSUS_PANE_ID = "versus";

export interface VersusOverlayProps {
  controller: VersusController;
  onClose: () => void;
  onBack: () => void;
}

/**
 * The versus view in the embedded overlay look (legacy `no-popup` modal
 * `#versus-modal` with its single "Versus" tab).
 */
export function VersusOverlay({
  controller,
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
            <VersusView controller={controller} />
          </section>
        </div>
      </div>
    </Modal>
  );
}
