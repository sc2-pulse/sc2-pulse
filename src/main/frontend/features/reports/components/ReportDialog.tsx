import { useQuery } from "@tanstack/react-query";
import { modTagsQuery } from "../../../core/queries/reports";
import { useApiClient } from "../../../ui/api";
import { Modal, ModalCloseButton } from "../../../ui/Modal";
import type { ReportsController } from "../controller";
import { ReportForm } from "./ReportForm";

export interface ReportDialogProps {
  controller: ReportsController;
  open: boolean;
  onClose: () => void;
}

/**
 * Legacy `#report-character-modal`: the report form of the shown character
 * and the moderators who review it.
 */
export function ReportDialog({ controller, open, onClose }: ReportDialogProps) {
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
        <ReportForm controller={controller} />
      </div>
    </Modal>
  );
}
