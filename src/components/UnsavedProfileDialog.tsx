import { Check } from "lucide-react";
import { ClubDialog } from "./ClubDialog";

interface UnsavedProfileDialogProps {
  onSave: () => void;
  onDiscard: () => void;
  /** Closing the pop-up any other way (Escape, the X, clicking outside) also keeps editing. */
  onKeepEditing: () => void;
}

/** Asks what to do with unsaved profile edits before leaving the Profile tab. */
export function UnsavedProfileDialog({ onSave, onDiscard, onKeepEditing }: UnsavedProfileDialogProps) {
  return (
    <ClubDialog title="Unsaved profile changes" onClose={onKeepEditing}>
      <div className="unsaved-dialog">
        <h2>Save your profile changes?</h2>
        <p>You changed your profile but haven't saved it. If you leave now, those changes will be lost.</p>
        <div className="unsaved-dialog-actions">
          <button type="button" className="btn btn-primary" onClick={onSave}>
            <Check size={16} /> Save changes
          </button>
          <button type="button" className="btn btn-secondary" onClick={onKeepEditing}>
            Keep editing
          </button>
          <button type="button" className="btn btn-ghost btn-danger" onClick={onDiscard}>
            Discard changes
          </button>
        </div>
      </div>
    </ClubDialog>
  );
}
