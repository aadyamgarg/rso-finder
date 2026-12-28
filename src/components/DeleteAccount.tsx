import { Trash2 } from "lucide-react";
import { useState } from "react";

/**
 * Delete account, at the bottom of Profile. The first click only opens a warning that says what goes;
 * nothing is deleted until "Delete everything" is pressed.
 */
export function DeleteAccount({ onDelete }: { onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function deleteEverything() {
    setDeleting(true);
    setError(null);
    try {
      await onDelete();
    } catch (problem) {
      setError((problem as Error).message);
      setDeleting(false);
    }
  }

  if (!confirming) {
    return (
      <div className="delete-account">
        <button type="button" className="btn btn-ghost btn-danger" onClick={() => setConfirming(true)}>
          <Trash2 size={15} /> Delete account
        </button>
      </div>
    );
  }

  return (
    <div className="delete-account delete-account-confirm" role="alertdialog" aria-labelledby="delete-account-title">
      <h3 id="delete-account-title">Delete your account?</h3>
      <p>
        This permanently deletes your account, profile, quiz results, shortlist, classes, and resume, plus every
        review, question, and answer you posted (and the answers others left on your questions). It can't be undone.
      </p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="delete-account-actions">
        <button type="button" className="btn btn-danger-solid" onClick={() => void deleteEverything()} disabled={deleting}>
          {deleting ? "Deleting…" : "Delete everything"}
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)} disabled={deleting}>
          Keep my account
        </button>
      </div>
    </div>
  );
}
