import { Modal, ModalCloseButton } from "../../../ui/Modal";
import type { RevealController } from "../controller";
import { RevealView } from "./RevealView";

export interface RevealDialogProps {
  controller: RevealController;
  /** Call the controller's `open` when opening it (legacy `show.bs.modal`). */
  open: boolean;
  onClose: () => void;
}

/** Legacy `#modal-reveal-player` (REVEALER): the reveal view. */
export function RevealDialog({ controller, open, onClose }: RevealDialogProps) {
  return (
    <Modal
      id="modal-reveal-player"
      titleId="modal-reveal-player-title"
      open={open}
      onClose={onClose}
      title="Reveal"
      size="lg"
      bodyClassName="text-left"
      footer={<ModalCloseButton onClick={onClose} />}
    >
      <RevealView controller={controller} />
    </Modal>
  );
}
