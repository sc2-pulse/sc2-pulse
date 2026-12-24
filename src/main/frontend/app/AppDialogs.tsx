import { useStoreState } from "../ui/useStoreState";
import { ReportDialog } from "../features/reports";
import { RevealDialog } from "../features/reveal";
import type { AppContext } from "./AppProviders";

/** The dialogs features open: the report and reveal forms. */
export function AppDialogs({ context }: { context: AppContext }) {
  const { dialogs } = context;
  const { reportFormOpen, revealFormOpen } = useStoreState(dialogs);
  return (
    <>
      <ReportDialog
        shownCharacterId={() =>
          context.character.shownCharacter()?.character.id ?? null
        }
        runRequest={context.requestStatus.run}
        showMessage={(header, body) => {
          void dialogs.showMessage(header, body);
        }}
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
