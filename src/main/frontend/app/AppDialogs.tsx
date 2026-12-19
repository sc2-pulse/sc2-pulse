import { useSyncExternalStore } from "react";
import { ReportDialog } from "../features/reports";
import { RevealDialog } from "../features/reveal";
import type { AppContext } from "./AppProviders";

/** The dialogs features open (plan §11.3): the report and reveal forms. */
export function AppDialogs({ context }: { context: AppContext }) {
  const { dialogs } = context;
  const { reportFormOpen, revealFormOpen } = useSyncExternalStore(
    dialogs.subscribe,
    dialogs.getState,
    dialogs.getState,
  );
  return (
    <>
      <ReportDialog
        controller={context.reports}
        open={reportFormOpen}
        onClose={() => {
          void dialogs.closeReportForm();
        }}
      />
      <RevealDialog
        controller={context.reveal}
        open={revealFormOpen}
        onClose={() => {
          void dialogs.closeRevealForm();
        }}
      />
    </>
  );
}
