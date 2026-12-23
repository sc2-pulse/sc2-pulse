// The app's modal dialogs that features open (plan §11.3): the report form,
// the reveal form and the generic message dialog (legacy
// `#report-character-modal`, `#modal-reveal-player`, `#modal-generic`).

import { createStore } from "zustand/vanilla";
import type { ReadonlyStore } from "../../core/services/store";

export interface MessageDialog {
  readonly header: string;
  readonly body: string;
}

export interface DialogsState {
  readonly reportFormOpen: boolean;
  readonly revealFormOpen: boolean;
  readonly message: MessageDialog | null;
}

export interface Dialogs extends ReadonlyStore<DialogsState> {
  readonly openReportForm: () => void;
  readonly closeReportForm: () => Promise<void>;
  readonly openRevealForm: () => void;
  readonly closeRevealForm: () => Promise<void>;
  /** Shows a message; resolves once it's shown (legacy `showGenericModal`). */
  readonly showMessage: (header: string, body: string) => Promise<void>;
  readonly dismissMessage: () => void;
}

export function createDialogs(): Dialogs {
  const store = createStore<DialogsState>(() => ({
    reportFormOpen: false,
    revealFormOpen: false,
    message: null,
  }));
  return {
    getState: store.getState,
    subscribe: store.subscribe,
    openReportForm: () => {
      store.setState({ reportFormOpen: true });
    },
    closeReportForm: () => {
      store.setState({ reportFormOpen: false });
      return Promise.resolve();
    },
    openRevealForm: () => {
      store.setState({ revealFormOpen: true });
    },
    closeRevealForm: () => {
      store.setState({ revealFormOpen: false });
      return Promise.resolve();
    },
    showMessage: (header, body) => {
      store.setState({ message: { header, body } });
      return Promise.resolve();
    },
    dismissMessage: () => {
      store.setState({ message: null });
    },
  };
}
