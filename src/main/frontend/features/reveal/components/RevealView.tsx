import type { RevealController } from "../controller";
import { ImportForm } from "./ImportForm";
import { ProPlayerEditor } from "./ProPlayerEditor";
import { RevealLog } from "./RevealLog";
import { RevealPlayerForm } from "./RevealPlayerForm";

export interface RevealViewProps {
  controller: RevealController;
}

/**
 * The body of the legacy modal `#modal-reveal-player` (REVEALER): imports,
 * the reveal or unlink of the shown account, the pro player form, the log.
 */
export function RevealView({ controller }: RevealViewProps) {
  return (
    <>
      <ImportForm controller={controller} />
      <div className="c-divider-hr"></div>
      <RevealPlayerForm controller={controller} />
      <div className="c-divider-hr"></div>
      <ProPlayerEditor controller={controller} />
      <div className="c-divider-hr"></div>
      <RevealLog controller={controller} />
    </>
  );
}
