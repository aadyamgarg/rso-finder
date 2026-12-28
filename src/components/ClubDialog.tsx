import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/** A pop-up over the page. Escape, the close button, or clicking outside it closes it. */
export function ClubDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    // jsdom (used by the tests) has no showModal, so fall back to a plain open dialog there.
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="club-dialog"
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <button type="button" className="club-dialog-close" onClick={onClose} aria-label="Close">
        <X size={18} />
      </button>
      {children}
    </dialog>
  );
}
