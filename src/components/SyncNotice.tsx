import { CloudOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { getSyncStatus, subscribeSyncStatus, uploadNow } from "../lib/accountSync";

/** Appears only when changes couldn't be saved to the account, with a way to try again. */
export function SyncNotice() {
  const status = useSyncExternalStore(subscribeSyncStatus, getSyncStatus);
  if (status !== "error") return null;
  return (
    <div className="sync-notice" role="alert">
      <CloudOff size={16} />
      <span>Couldn't save your latest changes to your account. They're kept on this device for now.</span>
      <button type="button" className="btn btn-ghost" onClick={() => void uploadNow()}>
        Try again
      </button>
    </div>
  );
}
