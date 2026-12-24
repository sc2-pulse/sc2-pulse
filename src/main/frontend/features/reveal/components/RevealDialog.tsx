import { useState } from "react";
import type { LadderTeamMember } from "../../../core/queries/characters";
import type { RunRequest } from "../../../core/services/requests";
import { Modal, ModalCloseButton } from "../../../ui/Modal";
import { RevealView } from "./RevealView";

export interface RevealDialogProps {
  open: boolean;
  onClose: () => void;
  /** The shown character, null if none is shown. */
  shownCharacter: () => LadderTeamMember | null;
  /** After a reveal or unlink: the character again, on its Links tab (legacy). */
  showRevealed: (characterId: number) => void;
  runRequest: RunRequest;
  /** Shows a failed save of a pro player. */
  showError: (error: unknown) => void;
}

/** Legacy `#modal-reveal-player` (REVEALER): the reveal view. */
export function RevealDialog({
  open,
  onClose,
  shownCharacter,
  showRevealed,
  runRequest,
  showError,
}: RevealDialogProps) {
  // Every open starts over, also while the last one still fades out.
  const [opened, setOpened] = useState({ open, count: 0 });
  if (opened.open !== open)
    setOpened({ open, count: opened.count + (open ? 1 : 0) });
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
      <RevealView
        key={opened.count}
        shownCharacter={shownCharacter}
        onRevealed={(characterId) => {
          onClose();
          showRevealed(characterId);
        }}
        runRequest={runRequest}
        showError={showError}
      />
    </Modal>
  );
}
