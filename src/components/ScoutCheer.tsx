import { X } from "lucide-react";
import { useEffect } from "react";
import { MascotSays } from "./Mascot";

/** How long the cheer stays up before it goes away by itself. */
export const CHEER_MS = 4000;

export interface Cheer {
  /** Changes for every new cheer, so the same message twice still shows again. */
  id: number;
  message: string;
}

/**
 * Scout pops up in the corner to celebrate, then goes away after a few seconds. Screen readers
 * announce it. The close button hides it right away.
 */
export function ScoutCheer({ cheer, onDone }: { cheer: Cheer | null; onDone: () => void }) {
  useEffect(() => {
    if (!cheer) return;
    const timer = window.setTimeout(onDone, CHEER_MS);
    return () => window.clearTimeout(timer);
  }, [cheer, onDone]);

  return (
    <div className="scout-cheer-region" role="status" aria-live="polite">
      {cheer && (
        <div className="scout-cheer" key={cheer.id}>
          <MascotSays size={70} mood="cheering">{cheer.message}</MascotSays>
          <button type="button" className="scout-cheer-close" onClick={onDone} aria-label="Close">
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
