import { useQuery } from "@tanstack/react-query";
import { modTagsQuery } from "../../../core/queries/reports";
import type { RunRequest } from "../../../core/services/requests";
import { useApiClient } from "../../../ui/api";
import { Modal, ModalCloseButton } from "../../../ui/Modal";
import { ReportForm } from "./ReportForm";

export interface ReportDialogProps {
  open: boolean;
  onClose: () => void;
  /** The character to report, null if none is shown. */
  shownCharacterId: () => number | null;
  runRequest: RunRequest;
  /** The app's message dialog (legacy `BootstrapUtil.showGenericModal`). */
  showMessage: (header: string, body: string) => void;
}

/**
 * Legacy `#report-character-modal`: the report form of the shown character
 * and the moderators who review it.
 */
export function ReportDialog({
  open,
  onClose,
  shownCharacterId,
  runRequest,
  showMessage,
}: ReportDialogProps) {
  const client = useApiClient();
  const modTags = useQuery({ ...modTagsQuery(client), enabled: open });
  return (
    <Modal
      id="report-character-modal"
      titleId="report-character-modal-title"
      open={open}
      onClose={onClose}
      title="Report player"
      size="xl"
      centered
      footer={<ModalCloseButton onClick={onClose} />}
    >
      <div id="report-character-menu">
        <div>
          {"Your report will be reviewed by moderators. "}
          <strong className="text-danger">
            Confirmed reports will be publicly visible.
          </strong>
          {" Moderators: "}
          <span>{modTags.data?.join(", ")}</span>
        </div>
        <ReportForm
          shownCharacterId={shownCharacterId}
          runRequest={runRequest}
          onReported={() => {
            onClose();
            showMessage(
              "Report submitted",
              "Report has been submitted. It will be reviewed by moderators.",
            );
          }}
        />
      </div>
    </Modal>
  );
}
