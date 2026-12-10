import {
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { EMBED_BACKDROP_CLOSE } from "../core/settings/keys";
import { classNames } from "./classNames";
import { lockModalBody } from "./modalBody";
import { useSetting } from "./settings";
import { useFadeTransition } from "./useFadeTransition";
import { useIsClient } from "./useIsClient";

const SIZE_CLASSES = { lg: "modal-lg", xl: "modal-xl" } as const;

export interface ModalProps {
  open: boolean;
  /** Close button, Esc, backdrop click (side columns of embedded ones, if enabled). */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  id?: string;
  size?: keyof typeof SIZE_CLASSES;
  centered?: boolean;
  /** Legacy `modal-complex` dialog layout. */
  complex?: boolean;
  /** Rendered in place as a page section (legacy `no-popup`): no backdrop, no fade. */
  embedded?: boolean;
  /** Shows the left back button (legacy `close-left`). */
  onBack?: () => void;
}

function useModalBody(active: boolean, embedded: boolean): void {
  useEffect(() => {
    if (!active) return;
    return lockModalBody(embedded ? "embedded" : "popup");
  }, [active, embedded]);
}

// Bootstrap 4 closes on Esc while focus is inside the modal.
function useEscapeToClose(
  modalRef: RefObject<HTMLDivElement | null>,
  active: boolean,
  onClose: () => void,
): void {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const modal = modalRef.current;
    if (!active || modal === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      close();
    };
    modal.addEventListener("keydown", onKeyDown);
    return () => {
      modal.removeEventListener("keydown", onKeyDown);
    };
  }, [modalRef, active]);
}

const SIDE_SECTIONS = ".section-side";

// Legacy "embed-backdrop-close" setting: the page's side columns act as the backdrop of embedded
// modals. Legacy marks them `backdrop` while the setting is on and `backdrop-active` while an
// embedded modal is shown; legacy modals still use those classes during coexistence.
function useEmbeddedBackdropClose(
  modalRef: RefObject<HTMLDivElement | null>,
  active: boolean,
  onClose: () => void,
): void {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const modal = modalRef.current;
    if (!active || modal === null) return;
    const sections = [...document.querySelectorAll<HTMLElement>(SIDE_SECTIONS)];
    const addedBackdrop = sections.filter(
      (section) => !section.classList.contains("backdrop"),
    );
    const onClick = () => {
      close();
    };
    for (const section of sections) {
      section.classList.add("backdrop", "backdrop-active");
      section.addEventListener("click", onClick);
    }
    return () => {
      const otherEmbeddedShown = [
        ...document.querySelectorAll(".modal.no-popup.show"),
      ].some((other) => other !== modal);
      for (const section of sections) {
        section.removeEventListener("click", onClick);
        if (!otherEmbeddedShown) section.classList.remove("backdrop-active");
      }
      for (const section of addedBackdrop) {
        section.classList.remove("backdrop");
      }
    };
  }, [modalRef, active]);
}

// Bootstrap 4 behavior: focus the dialog, keep focus inside, close on backdrop click.
// Restores focus on close (Bootstrap only did that for data-api triggers).
function usePopupFocusAndBackdrop(
  modalRef: RefObject<HTMLDivElement | null>,
  active: boolean,
  onClose: () => void,
): void {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    const modal = modalRef.current;
    if (!active || modal === null) return;
    const previousFocus = document.activeElement;
    if (!modal.contains(previousFocus)) modal.focus();

    const onFocusIn = (event: FocusEvent) => {
      // Other modals (legacy ones during coexistence) manage their own focus.
      if (
        event.target instanceof Element &&
        event.target.closest(".modal") === null
      ) {
        modal.focus();
      }
    };
    // A press that starts inside the dialog and ends on the backdrop is not a backdrop click.
    let pressStartedOnBackdrop = false;
    const onMouseDown = (event: MouseEvent) => {
      pressStartedOnBackdrop = event.target === modal;
    };
    const onClick = (event: MouseEvent) => {
      if (pressStartedOnBackdrop && event.target === modal) close();
    };
    document.addEventListener("focusin", onFocusIn);
    modal.addEventListener("mousedown", onMouseDown);
    modal.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      modal.removeEventListener("mousedown", onMouseDown);
      modal.removeEventListener("click", onClick);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [modalRef, active]);
}

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  id,
  size,
  centered = false,
  complex = false,
  embedded = false,
  onBack,
}: ModalProps) {
  const titleId = useId();
  const modalRef = useRef<HTMLDivElement>(null);
  const isClient = useIsClient();
  const { mounted, shown } = useFadeTransition(open, !embedded);
  const backdropClose = useSetting(EMBED_BACKDROP_CLOSE);
  useModalBody(mounted, embedded);
  useEmbeddedBackdropClose(
    modalRef,
    open && embedded && backdropClose,
    onClose,
  );
  usePopupFocusAndBackdrop(modalRef, open && !embedded && isClient, onClose);
  useEscapeToClose(modalRef, open && (embedded || isClient), onClose);

  if (!mounted || (!embedded && !isClient)) return null;

  const dialog = (
    <div
      className={classNames(
        "modal-dialog",
        centered && "modal-dialog-centered",
        complex && "modal-complex",
        size !== undefined && SIZE_CLASSES[size],
      )}
      role="document"
    >
      <div className="modal-content">
        <div className="modal-header">
          {onBack !== undefined && (
            <button
              className="close close-left"
              type="button"
              aria-label="Back"
              onClick={onBack}
            >
              <span aria-hidden="true">&lArr;</span>
            </button>
          )}
          <h2 className="modal-title" id={titleId}>
            {title}
          </h2>
          <button
            type="button"
            className="close"
            aria-label="Close"
            onClick={onClose}
          >
            <span aria-hidden="true">&times;</span>
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer !== undefined && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div
        ref={modalRef}
        id={id}
        className="modal no-popup mb-3 show"
        role="dialog"
        aria-labelledby={titleId}
      >
        {dialog}
      </div>
    );
  }

  return createPortal(
    <>
      <div
        ref={modalRef}
        id={id}
        className={classNames("modal fade", shown && "show")}
        style={{ display: "block" }}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {dialog}
      </div>
      <div className={classNames("modal-backdrop fade", shown && "show")} />
    </>,
    document.body,
  );
}
