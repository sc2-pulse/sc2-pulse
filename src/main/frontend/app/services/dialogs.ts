// The app's modal dialogs that features open (plan §11.3): the report form,
// the reveal form and the generic message dialog (legacy
// `#report-character-modal`, `#modal-reveal-player`, `#modal-generic`).

export interface MessageDialog {
  readonly header: string;
  readonly body: string;
}

export interface DialogsState {
  readonly reportFormOpen: boolean;
  readonly revealFormOpen: boolean;
  readonly message: MessageDialog | null;
}

export interface Dialogs {
  readonly getState: () => DialogsState;
  readonly subscribe: (listener: () => void) => () => void;
  readonly openReportForm: () => void;
  readonly closeReportForm: () => Promise<void>;
  readonly openRevealForm: () => void;
  readonly closeRevealForm: () => Promise<void>;
  /** Shows a message; resolves once it's shown (legacy `showGenericModal`). */
  readonly showMessage: (header: string, body: string) => Promise<void>;
  readonly dismissMessage: () => void;
}

export function createDialogs(): Dialogs {
  let state: DialogsState = {
    reportFormOpen: false,
    revealFormOpen: false,
    message: null,
  };
  const listeners = new Set<() => void>();
  const update = (next: Partial<DialogsState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    openReportForm: () => {
      update({ reportFormOpen: true });
    },
    closeReportForm: () => {
      update({ reportFormOpen: false });
      return Promise.resolve();
    },
    openRevealForm: () => {
      update({ revealFormOpen: true });
    },
    closeRevealForm: () => {
      update({ revealFormOpen: false });
      return Promise.resolve();
    },
    showMessage: (header, body) => {
      update({ message: { header, body } });
      return Promise.resolve();
    },
    dismissMessage: () => {
      update({ message: null });
    },
  };
}
