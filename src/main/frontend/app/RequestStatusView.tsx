import { useEffect, useSyncExternalStore } from "react";
import { reloadPage } from "../core/browser/environment";
import { classNames } from "../ui/classNames";
import { Modal, ModalCloseButton } from "../ui/Modal";
import type { Dialogs } from "./services/dialogs";
import type { RequestStatus } from "./services/requestStatus";

/** Legacy `SC2Restful.REDIRECT_PAGE_TIMEOUT_MILLIS`. */
export const VERSION_RELOAD_MILLIS = 3500;

// Legacy `Session.reload`: reloads once no request runs.
function useVersionReload(versionChanged: boolean, pending: number): void {
  useEffect(() => {
    if (!versionChanged || pending > 0) return;
    const timeout = setTimeout(reloadPage, VERSION_RELOAD_MILLIS);
    return () => {
      clearTimeout(timeout);
    };
  }, [versionChanged, pending]);
}

/**
 * The app's request status (legacy `fragments/app :: modal-essential` and
 * `#status-generating-fullscreen`): the loading overlay, the error dialog,
 * the version update dialog and the generic message dialog.
 */
export function RequestStatusView({
  status,
  dialogs,
}: {
  status: RequestStatus;
  dialogs: Dialogs;
}) {
  const { pending, error, versionChanged } = useSyncExternalStore(
    status.subscribe,
    status.getState,
    status.getState,
  );
  const { message } = useSyncExternalStore(
    dialogs.subscribe,
    dialogs.getState,
    dialogs.getState,
  );
  useVersionReload(versionChanged, pending);
  return (
    <>
      <div
        id="status-generating-fullscreen"
        className={classNames(
          "status-generating-begin position-absolute w-100 h-100",
          pending === 0 && "invisible",
        )}
      >
        <div className="d-flex justify-content-center w-100 h-100">
          <span
            className="align-self-center spinner-border text-primary"
            role="status"
            aria-hidden="true"
          ></span>
        </div>
      </div>
      <Modal
        id="error-generation"
        open={error !== null}
        onClose={status.dismissError}
        title="Generation error"
        centered
        footer={<ModalCloseButton onClick={status.dismissError} />}
      >
        {"An error has occurred while generating your ladder. "}
        <div id="error-generation-text" className="text-danger">
          {error}
        </div>
      </Modal>
      <Modal
        id="application-version-update"
        open={versionChanged}
        onClose={() => undefined}
        title={
          <>
            {"Updating application "}
            <span
              className="align-self-center spinner-border text-primary"
              role="status"
              aria-hidden="true"
            ></span>
          </>
        }
        centered
      >
        A new application version has been released. We need to update your
        local version before you can continue using the website. Please reload
        the page if nothing happens in 10 seconds.
      </Modal>
      <Modal
        id="modal-generic"
        open={message !== null}
        onClose={dialogs.dismissMessage}
        title={<span className="title-text">{message?.header}</span>}
        centered
        footer={<ModalCloseButton onClick={dialogs.dismissMessage} />}
      >
        {message?.body}
      </Modal>
    </>
  );
}
