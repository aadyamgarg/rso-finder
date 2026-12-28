import { Check } from "lucide-react";
import type { ReactNode } from "react";

/** A pill that toggles on and off, as in the quiz and profile hobby and interest lists. */
export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`chip ${active ? "chip-active" : ""}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {active && <Check size={14} strokeWidth={2.5} />}
      {children}
    </button>
  );
}
